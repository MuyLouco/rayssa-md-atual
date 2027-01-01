import { createHmac } from 'node:crypto';
import { getSocket } from '../conexao/estado.js';
import { logger } from '../../ferramentas/logger.js';
import { db } from '../../banco/db.js';
import {
  listAluguel, getAluguel, addAluguel, addAluguelDono, delAluguel,
  formatarTempoDetalhado, HORAS_INFINITO, getPlanosAluguel, setPrecoPlanoAluguel,
  definirClienteAluguel, definirDonoAluguel, transferirGrupoAluguel, comprarAluguel, listarPlanosDoUsuario, transferirCliente, setNomeGrupo,
} from '../../sistemas/aluguel.js';
import { isRpgEnabled, setRpgEnabled, disableRpgOnJoin } from '../../rpg/services/groupService.js';
import { getNglPublicSession, submitNgl } from '../../sistemas/ngl.js';
import { getPppPublicSession, submitPpp } from '../../sistemas/ppp.js';
import { criarPagamentoSite, statusPagamentoSite, ativarPagamentoSite, criarRecargaSaldoSite, statusRecargaSaldoSite, setConn as setPagamentoConn } from '../../sistemas/pagamento.js';
import { getSaldo, historicoUsuario, adicionarSaldo, removerSaldo, reservarAluguel, confirmarReservaAluguel, estornarReservaAluguel, recuperarReservasAluguel } from '../../sistemas/saldo.js';
import { registerCallPlayerActions } from './call_player_actions.js';
import { PLANOS_VIP, PLANOS_VIPGP, getVip, getVipGrupo, comprarVip, comprarVipGrupo, formatarTempoVip } from '../../sistemas/vip.js';

const MAX_ACTION_LEN = 80;
let reservasRecuperadas = false;

try {
  db.exec(`
    CREATE TABLE IF NOT EXISTS rent_admin_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      action TEXT NOT NULL,
      group_jid TEXT NOT NULL DEFAULT '',
      group_name TEXT NOT NULL DEFAULT '',
      client_before TEXT NOT NULL DEFAULT '',
      client_after TEXT NOT NULL DEFAULT '',
      detail TEXT NOT NULL DEFAULT '',
      created_at INTEGER NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_rent_admin_log_created ON rent_admin_log(created_at DESC);
  `);
} catch {}

const qRentLog = (() => {
  try {
    return {
      add: db.prepare('INSERT INTO rent_admin_log(action,group_jid,group_name,client_before,client_after,detail,created_at) VALUES(?,?,?,?,?,?,?)'),
      list: db.prepare('SELECT id,action,group_name,client_before,client_after,detail,created_at FROM rent_admin_log ORDER BY id DESC LIMIT ?'),
    };
  } catch { return null; }
})();

function rentLog(action, row, extra = {}) {
  if (!qRentLog?.add) return;
  try {
    qRentLog.add.run(
      String(action || '').slice(0, 60),
      String(row?.group_jid || '').slice(0, 120),
      String(extra.groupName || row?.nome_grupo || 'Grupo').slice(0, 160),
      String(extra.before ?? row?.cliente ?? '').replace(/@(s\.whatsapp\.net|lid)$/i, '').slice(0, 40),
      String(extra.after ?? '').replace(/@(s\.whatsapp\.net|lid)$/i, '').slice(0, 40),
      String(extra.detail || '').slice(0, 300),
      Date.now(),
    );
  } catch {}
}

function makeToken(apiKey, value, namespace = 'generic') {
  return createHmac('sha256', apiKey)
    .update(`${namespace}:${String(value)}`)
    .digest('hex')
    .slice(0, 32);
}

async function joinGroupVerified(conn, inviteCode, beforeEntry = () => {}) {
  const code = String(inviteCode || '').trim();
  if (!conn || !code) throw new Error('Link de grupo inválido.');
  let info = null;
  try { info = await conn.groupGetInviteInfo(code); } catch (e) {
    throw new Error('Não foi possível abrir este convite. Gere um novo link do grupo e tente novamente.');
  }
  let groupJid = String(info?.id || '');
  let groupName = String(info?.subject || 'Grupo');
  if (!groupJid.endsWith('@g.us')) throw new Error('Não foi possível identificar o grupo do convite.');
  beforeEntry(groupJid);

  const participating = async () => {
    try {
      const all = await conn.groupFetchAllParticipating();
      const meta = groupJid ? all?.[groupJid] : null;
      if (meta?.id || (groupJid && all?.[groupJid])) return { groupJid, groupName: String(meta?.subject || groupName) };
    } catch {}
    if (groupJid) {
      try {
        const meta = await conn.groupMetadata(groupJid);
        const me = String(conn?.user?.id || '').split(':')[0].split('@')[0].replace(/\D/g, '');
        const inside = Boolean(me) && (meta?.participants || []).some(p => [p?.id,p?.phoneNumber,p?.jid,p?.lid].some(id => String(id||'').split(':')[0].split('@')[0].replace(/\D/g,'')===me));
        if (meta?.id && inside) return { groupJid: String(meta.id), groupName: String(meta.subject || groupName) };
      } catch {}
    }
    return null;
  };

  const already = await participating();
  if (already) return {...already,newlyJoined:false};

  let joinError = null, joinResult = null;
  try {
    // Desativa antes da entrada por convite para evitar prêmio na primeira mensagem.
    disableRpgOnJoin(groupJid);
    joinResult = await conn.groupAcceptInvite(code);
    const ret = typeof joinResult === 'string' ? joinResult : (joinResult?.id || joinResult?.gid || '');
    if (ret && ret !== '[object Object]' && String(ret)!==groupJid) throw new Error('O convite retornou um grupo diferente do esperado.');
  } catch (e) { joinError = e; }

  // A entrada pode levar alguns segundos para aparecer na sessão do WhatsApp.
  for (let i = 0; i < 15; i += 1) {
    const ok = await participating();
    if (ok) return {...ok,newlyJoined:true};
    await new Promise(r => setTimeout(r, 800));
  }

  const raw = `${joinError?.message || joinError || ''} ${JSON.stringify(joinResult || {})}`.toLowerCase();
  if (/request|pending|approval|approve|restricted|join[-_ ]?request/.test(raw)) {
    throw new Error('O grupo exige aprovação para entrar. Aprove a solicitação da Rayssa no WhatsApp e tente a ativação novamente.');
  }
  if (/not-authorized|forbidden|401|403/.test(raw)) {
    throw new Error('O WhatsApp recusou a entrada neste grupo. Gere um novo link de convite e tente novamente.');
  }
  throw new Error('A Rayssa não apareceu no grupo após a tentativa de entrada. Gere um novo link de convite e confirme que novos participantes podem entrar.');
}

async function getGroups() {
  const conn = getSocket() || global.conn;
  if (!conn) throw new Error('Socket do WhatsApp ainda não está disponível.');
  if (typeof conn.groupFetchAllParticipating !== 'function') {
    throw new Error('A sessão do WhatsApp ainda não disponibilizou a consulta de grupos.');
  }

  // Logo após a conexão, o WhatsApp pode ainda estar sincronizando os grupos.
  // Faz novas leituras curtas antes de devolver uma lista vazia ao painel.
  let obj = {};
  let lastError = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      obj = await conn.groupFetchAllParticipating();
      if (obj && Object.keys(obj).length) break;
    } catch (err) {
      lastError = err;
    }
    if (attempt < 2) await new Promise(resolve => setTimeout(resolve, 900));
  }
  if ((!obj || !Object.keys(obj).length) && lastError) {
    throw new Error(`Não foi possível carregar os grupos do WhatsApp: ${String(lastError.message || lastError).slice(0, 180)}`);
  }

  return Object.entries(obj || {}).map(([jid, meta]) => ({
    jid,
    name: String(meta?.subject || 'Grupo sem nome').trim(),
    participants: Array.isArray(meta?.participants) ? meta.participants.length : 0,
  })).sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

export function createControlRegistry({ apiKey }) {
  if (!reservasRecuperadas) { recuperarReservasAluguel(); reservasRecuperadas = true; }
  const actions = new Map();

  const register = (name, config) => {
    const key = String(name || '').trim();
    if (!key || key.length > MAX_ACTION_LEN || !/^[a-z0-9_.-]+$/i.test(key)) throw new Error(`Ação inválida: ${key}`);
    if (actions.has(key)) throw new Error(`Ação duplicada: ${key}`);
    actions.set(key, {
      description: String(config?.description || '').slice(0, 180),
      dangerous: Boolean(config?.dangerous),
      handler: config?.handler,
    });
  };

  const groupByToken = async (token) => {
    const groups = await getGroups();
    return groups.find(g => makeToken(apiKey, g.jid, 'group') === String(token || '')) || null;
  };

  const rentByToken = (token) => listAluguel().find(r => r?.group_jid && r.horas > 0 && makeToken(apiKey, r.group_jid, 'rent') === String(token || '')) || null;

  register('system.capabilities', {
    description: 'Lista capacidades administrativas disponíveis para o painel.',
    handler: async () => ({
      version: 1,
      actions: [...actions.entries()].map(([name, meta]) => ({ name, description: meta.description, dangerous: meta.dangerous })),
    }),
  });

  register('system.snapshot', {
    description: 'Resumo operacional da Rayssa para o painel.',
    handler: async () => {
      const conn = getSocket();
      let groupCount = 0;
      try { groupCount = (await getGroups()).length; } catch {}
      const rents = listAluguel().filter(r => r?.group_jid && r.horas > 0);
      return {
        whatsappConnected: Boolean(conn),
        groupCount,
        activeRents: rents.length,
        clientRents: rents.filter(r => !r.dono).length,
        ownerRents: rents.filter(r => r.dono).length,
        uptimeSeconds: Math.floor(process.uptime()),
      };
    },
  });

  register('whatsapp.groups.list', {
    description: 'Lista grupos atuais da sessão da Rayssa.',
    handler: async () => {
      const groups = await getGroups();
      return { groups: groups.map(g => ({ token: makeToken(apiKey, g.jid, 'group'), name: g.name, participants: g.participants })) };
    },
  });

  register('whatsapp.group.info', {
    description: 'Consulta dados seguros de um grupo.',
    handler: async (args) => {
      const group = await groupByToken(args?.groupToken);
      if (!group) throw new Error('Grupo não encontrado.');
      return { group: { token: makeToken(apiKey, group.jid, 'group'), name: group.name, participants: group.participants } };
    },
  });

  register('whatsapp.group.send', {
    description: 'Envia mensagem textual para um grupo selecionado.',
    dangerous: true,
    handler: async (args) => {
      const groupToken = String(args?.groupToken || '').trim();
      const message = String(args?.message || '').trim().slice(0, 700);
      if (!groupToken || !message) throw new Error('Grupo ou mensagem vazios.');
      const group = await groupByToken(groupToken);
      if (!group) throw new Error('Grupo não encontrado. Atualize a lista.');
      const conn = getSocket();
      await conn.sendMessage(group.jid, { text: message });
      return { groupName: group.name, message };
    },
  });

  registerCallPlayerActions({register,getConn:()=>getSocket()||global.conn,tokenFor:value=>makeToken(apiKey,value,'call-player')});

  register('rent.list', {
    description: 'Lista aluguéis ativos com dados completos para o painel do dono.',
    handler: async () => {
      const conn = getSocket();
      const rows = listAluguel().filter(r => r?.group_jid && r.horas > 0);
      const now = Date.now();
      const rents = [];
      for (const r of rows) {
        let name = String(r.nome_grupo || '').trim();
        if (!name && conn) {
          try { name = String((await conn.groupMetadata(r.group_jid))?.subject || '').trim(); } catch {}
        }
        const hours = Number(r.horas || 0);
        const infinite = hours >= HORAS_INFINITO;
        const daysRemaining = infinite ? null : Math.max(0, Math.ceil(hours / 24));
        const status = infinite ? 'infinite' : hours <= 24 ? 'expiring' : hours <= 72 ? 'warning' : 'active';
        rents.push({
          token: makeToken(apiKey, r.group_jid, 'rent'),
          groupName: name || 'Grupo sem nome',
          type: r.dono ? 'owner' : 'client',
          client: r.dono ? '' : String(r.cliente || '').replace(/@(s\.whatsapp\.net|lid)$/i, ''),
          hours,
          hoursTotal: Number(r.horas_total || 0),
          infinite,
          remaining: formatarTempoDetalhado(hours),
          daysRemaining,
          status,
          courtesy: Boolean(r.cortesia),
          startedAt: Number(r.added_at || 0) * 1000,
          expiresAt: infinite ? null : now + hours * 60 * 60 * 1000,
        });
      }
      return {
        rents,
        summary: {
          total: rents.length,
          clients: rents.filter(r => r.type === 'client').length,
          owner: rents.filter(r => r.type === 'owner').length,
          expiring: rents.filter(r => r.status === 'expiring' || r.status === 'warning').length,
        },
      };
    },
  });

  register('rent.renew', {
    description: 'Adiciona uma quantidade exata de dias ao aluguel real.',
    dangerous: true,
    handler: async (args) => {
      const rentToken = String(args?.rentToken || '').trim();
      const days = Number(args?.days);
      if (!rentToken || !Number.isInteger(days) || days < 1 || days > 3650) throw new Error('Informe entre 1 e 3650 dias.');
      const current = rentByToken(rentToken);
      if (!current) throw new Error('Aluguel não encontrado ou já encerrado.');
      const hours = days * 24;
      if (current.dono) addAluguelDono(current.group_jid, hours);
      else addAluguel(current.group_jid, current.cliente || '', hours);
      const updated = getAluguel(current.group_jid);
      rentLog('renew', current, { detail: `+${days} dia(s)` });
      return { rentToken, days, remaining: formatarTempoDetalhado(updated?.horas || 0) };
    },
  });

  register('rent.client.set', {
    description: 'Define ou troca o cliente do aluguel sem alterar o tempo restante.',
    dangerous: true,
    handler: async (args) => {
      const rentToken = String(args?.rentToken || '').trim();
      const client = String(args?.client || '').replace(/\D/g, '').slice(0, 20);
      const current = rentByToken(rentToken);
      if (!current) throw new Error('Aluguel não encontrado ou já encerrado.');
      if (client.length < 8) throw new Error('Informe um número de cliente válido com DDI e DDD.');
      const result = definirClienteAluguel(current.group_jid, client);
      if (!result?.ok) throw new Error(result?.msg || 'Não foi possível alterar o cliente.');
      rentLog('client.set', current, { before: result.anterior, after: result.novo, detail: result.eraDono ? 'Convertido de dono para cliente' : 'Cliente transferido' });
      return { rentToken, client: result.novo, type: 'client', convertedFromOwner: Boolean(result.eraDono) };
    },
  });

  register('rent.owner.set', {
    description: 'Converte um aluguel de cliente para aluguel administrativo do dono.',
    dangerous: true,
    handler: async (args) => {
      const rentToken = String(args?.rentToken || '').trim();
      const current = rentByToken(rentToken);
      if (!current) throw new Error('Aluguel não encontrado ou já encerrado.');
      const result = definirDonoAluguel(current.group_jid);
      if (!result?.ok) throw new Error(result?.msg || 'Não foi possível converter o aluguel.');
      rentLog('owner.set', current, { before: result.anterior, detail: 'Convertido para aluguel do dono' });
      return { rentToken, type: 'owner' };
    },
  });

  register('rent.move_group', {
    description: 'Move o aluguel para outro grupo em que a Rayssa já participa.',
    dangerous: true,
    handler: async (args) => {
      const rentToken = String(args?.rentToken || '').trim();
      const groupToken = String(args?.groupToken || '').trim();
      const current = rentByToken(rentToken);
      if (!current) throw new Error('Aluguel não encontrado ou já encerrado.');
      const target = await groupByToken(groupToken);
      if (!target) throw new Error('Grupo de destino não encontrado. Atualize a lista de grupos.');
      const result = transferirGrupoAluguel(current.group_jid, target.jid, target.name);
      if (!result?.ok) throw new Error(result?.msg || 'Não foi possível mover o aluguel.');
      rentLog('move_group', current, { groupName: target.name, detail: `Movido de ${current.nome_grupo || 'grupo anterior'} para ${target.name}` });
      const conn = getSocket();
      if (conn && current.group_jid !== target.jid) {
        try { await conn.groupLeave(current.group_jid); }
        catch (err) { logger.warn(`[PAINEL] aluguel movido, mas falhou ao sair do grupo anterior: ${err?.message || err}`); }
      }
      return { rentToken: makeToken(apiKey, target.jid, 'rent'), previousRentToken: rentToken, groupName: target.name };
    },
  });

  register('rent.cancel', {
    description: 'Cancela o aluguel real e encerra a presença da Rayssa no grupo.',
    dangerous: true,
    handler: async (args) => {
      const rentToken = String(args?.rentToken || '').trim();
      const current = rentByToken(rentToken);
      if (!current) throw new Error('Aluguel não encontrado ou já encerrado.');
      const conn = getSocket();
      const groupName = String(current.nome_grupo || 'Grupo');
      rentLog('cancel', current, { detail: 'Aluguel cancelado pelo painel' });
      delAluguel(current.group_jid);
      if (conn) { try { await conn.groupLeave(current.group_jid); } catch (err) { logger.warn(`[PAINEL] aluguel removido, mas falhou ao sair do grupo: ${err?.message || err}`); } }
      return { rentToken, groupName };
    },
  });

  register('member.rent.list', {
    description: 'Lista os aluguéis ativos pertencentes ao WhatsApp verificado do membro.',
    handler: async (args) => {
      const phone = String(args?.phone || '').replace(/\D/g, '');
      if (phone.length < 10 || phone.length > 15) throw new Error('WhatsApp inválido.');
      const conn = getSocket();
      const rows = listarPlanosDoUsuario(`${phone}@s.whatsapp.net`);
      const rents = [];
      for (const r of rows) {
        let name = String(r.nome_grupo || '').trim();
        if (!name && conn) { try { name = String((await conn.groupMetadata(r.group_jid))?.subject || '').trim(); } catch {} }
        const hours = Number(r.horas || 0), infinite = hours >= HORAS_INFINITO;
        rents.push({
          token: makeToken(apiKey, r.group_jid, 'rent'), groupName: name || 'Grupo', hours,
          daysRemaining: infinite ? null : Math.max(0, Math.ceil(hours / 24)), infinite,
          remaining: formatarTempoDetalhado(hours), expiresAt: infinite ? null : Date.now() + hours * 3600000,
          courtesy: Boolean(r.cortesia), groupVip: (() => { const v=getVipGrupo(r.group_jid); return v ? { active:Boolean(v.infinito||v.dias>0), infinite:Boolean(v.infinito), days:Number(v.dias||0), label:formatarTempoVip(v) } : null })(),
        });
      }
      return { rents };
    },
  });

  register('member.rent.renew_balance', {
    description: 'Renova um aluguel do próprio membro usando saldo.', dangerous: true,
    handler: async (args) => {
      const phone=String(args?.phone||'').replace(/\D/g,''), rentToken=String(args?.rentToken||'').trim(), planId=Number(args?.planId);
      if(phone.length<10||phone.length>15) throw new Error('WhatsApp inválido.');
      const current=rentByToken(rentToken); if(!current) throw new Error('Aluguel não encontrado.');
      const ownerPhone=String(current.cliente||'').replace(/\D/g,''); if(ownerPhone!==phone) throw new Error('Este aluguel não pertence à sua conta.');
      const plan=getPlanosAluguel().find(p=>Number(p.id)===planId); if(!plan) throw new Error('Plano inválido.');
      const result=comprarAluguel(`${phone}@s.whatsapp.net`, current.group_jid, planId); if(!result?.ok) throw new Error(result?.msg||'Não foi possível renovar.');
      const updated=getAluguel(current.group_jid); rentLog('member.renew',current,{detail:`+${plan.dias} dia(s) pelo site`});
      return { ok:true, days:Number(plan.dias), remaining:formatarTempoDetalhado(updated?.horas||0), balance:Number(result.saldo||0), expiresAt:Number(updated?.horas||0)>=HORAS_INFINITO?null:Date.now()+Number(updated?.horas||0)*3600000 };
    },
  });

  register('member.rent.change_group', {
    description: 'Move o aluguel do membro para um novo grupo por link de convite.', dangerous: true,
    handler: async (args) => {
      const phone=String(args?.phone||'').replace(/\D/g,''), rentToken=String(args?.rentToken||'').trim();
      const current=rentByToken(rentToken); if(!current) throw new Error('Aluguel não encontrado.');
      if(String(current.cliente||'').replace(/\D/g,'')!==phone) throw new Error('Este aluguel não pertence à sua conta.');
      const match=String(args?.inviteLink||'').match(/chat\.whatsapp\.com\/([A-Za-z0-9_-]+)/i); if(!match?.[1]) throw new Error('Link de grupo inválido.');
      const conn=getSocket(); if(!conn) throw new Error('Rayssa está offline.');
      const verifyDestination=(groupJid)=>{
        const latest=getAluguel(current.group_jid);
        if(!latest||String(latest.cliente||'').replace(/\D/g,'')!==phone) throw new Error('O aluguel mudou durante a operação. Atualize os grupos.');
        if(groupJid!==current.group_jid&&getAluguel(groupJid)) throw new Error('O grupo de destino já possui aluguel ativo.');
      };
      let joined;
      try {
        joined=await joinGroupVerified(conn,match[1],verifyDestination);
        verifyDestination(joined.groupJid);
        const result=transferirGrupoAluguel(current.group_jid,joined.groupJid,joined.groupName);
        if(!result?.ok) throw new Error(result?.msg||'Não foi possível trocar o grupo.');
      } catch(error) {
        if(joined?.newlyJoined&&!getAluguel(joined.groupJid)) {try{await conn.groupLeave(joined.groupJid)}catch{}}
        throw error;
      }
      rentLog('member.move_group',current,{groupName:joined.groupName,detail:'Grupo alterado pelo assinante no site'});
      if(current.group_jid!==joined.groupJid){try{await conn.groupLeave(current.group_jid)}catch{}}
      return { ok:true, rentToken:makeToken(apiKey,joined.groupJid,'rent'), groupName:joined.groupName };
    },
  });

  register('member.rent.cancel', {
    description: 'Cancela um aluguel pertencente ao próprio membro, sem reembolso.', dangerous: true,
    handler: async (args) => {
      const phone=String(args?.phone||'').replace(/\D/g,''), rentToken=String(args?.rentToken||'').trim();
      const current=rentByToken(rentToken); if(!current) throw new Error('Aluguel não encontrado ou já encerrado.');
      if(String(current.cliente||'').replace(/\D/g,'')!==phone) throw new Error('Este aluguel não pertence à sua conta.');
      const groupName=String(current.nome_grupo||'Grupo'); rentLog('member.cancel',current,{detail:'Cancelado pelo assinante no site'}); delAluguel(current.group_jid);
      const conn=getSocket(); if(conn){try{await conn.groupLeave(current.group_jid)}catch{}}
      return { ok:true, groupName };
    },
  });

  register('member.rent.transfer_phone', {
    description: 'Transfere os aluguéis do número antigo para um novo WhatsApp verificado.', dangerous: true,
    handler: async (args) => {
      const oldPhone=String(args?.oldPhone||'').replace(/\D/g,''), newPhone=String(args?.newPhone||'').replace(/\D/g,'');
      if(oldPhone.length<10||newPhone.length<10) throw new Error('WhatsApp inválido.');
      let moved=0; for(const r of listarPlanosDoUsuario(`${oldPhone}@s.whatsapp.net`)){const x=transferirCliente(r.group_jid,newPhone); if(x?.ok)moved++;}
      return { ok:true, moved };
    },
  });

  register('vip.plans.list', {
    description: 'Lista os planos VIP de usuário e VIP de grupo.',
    handler: async () => ({
      userPlans: PLANOS_VIP.map(p=>({id:Number(p.id),days:Number(p.dias),label:String(p.label),price:Number(p.precoRC)})),
      groupPlans: PLANOS_VIPGP.map(p=>({id:Number(p.id),days:Number(p.dias),label:String(p.label),price:Number(p.precoRC)})),
    }),
  });

  register('member.vip.status', {
    description: 'Consulta VIP pessoal e VIP dos grupos alugados pelo membro.',
    handler: async (args) => {
      const phone=String(args?.phone||'').replace(/\D/g,''); if(phone.length<10) throw new Error('WhatsApp inválido.');
      const jid=`${phone}@s.whatsapp.net`, uv=getVip(jid);
      const groups=listarPlanosDoUsuario(jid).map(r=>{const v=getVipGrupo(r.group_jid);return {rentToken:makeToken(apiKey,r.group_jid,'rent'),groupName:String(r.nome_grupo||'Grupo'),active:Boolean(v&&(v.infinito||v.dias>0)),infinite:Boolean(v?.infinito),days:Number(v?.dias||0),label:v?formatarTempoVip(v):''}});
      return { userVip: uv?{active:Boolean(uv.infinito||uv.dias>0),infinite:Boolean(uv.infinito),days:Number(uv.dias||0),label:formatarTempoVip(uv)}:{active:false}, groups };
    },
  });

  register('member.vip.buy_balance', {
    description: 'Compra ou renova VIP pessoal usando saldo.', dangerous: true,
    handler: async (args) => {
      const phone=String(args?.phone||'').replace(/\D/g,''), planId=Number(args?.planId); if(phone.length<10) throw new Error('WhatsApp inválido.');
      const result=comprarVip(`${phone}@s.whatsapp.net`,planId); if(!result?.ok) throw new Error(result?.msg||'Não foi possível ativar o VIP.');
      const v=getVip(`${phone}@s.whatsapp.net`); return {ok:true,balance:Number(result.saldo||0),vip:{active:true,infinite:Boolean(v?.infinito),days:Number(v?.dias||0),label:formatarTempoVip(v)},plan:{id:Number(result.plano.id),label:String(result.plano.label),days:Number(result.plano.dias),price:Number(result.plano.precoRC)}};
    },
  });

  register('member.vip.group.buy_balance', {
    description: 'Compra ou renova VIP de um grupo alugado pelo membro usando saldo.', dangerous: true,
    handler: async (args) => {
      const phone=String(args?.phone||'').replace(/\D/g,''), rentToken=String(args?.rentToken||'').trim(), planId=Number(args?.planId); if(phone.length<10) throw new Error('WhatsApp inválido.');
      const current=rentByToken(rentToken); if(!current) throw new Error('Aluguel não encontrado.'); if(String(current.cliente||'').replace(/\D/g,'')!==phone) throw new Error('Este grupo não pertence à sua conta.');
      const result=comprarVipGrupo(`${phone}@s.whatsapp.net`,current.group_jid,planId); if(!result?.ok) throw new Error(result?.msg||'Não foi possível ativar o VIP do grupo.');
      const v=getVipGrupo(current.group_jid); return {ok:true,balance:Number(result.saldo||0),groupName:String(current.nome_grupo||'Grupo'),vip:{active:true,infinite:Boolean(v?.infinito),days:Number(v?.dias||0),label:formatarTempoVip(v)},plan:{id:Number(result.plano.id),label:String(result.plano.label),days:Number(result.plano.dias),price:Number(result.plano.precoRC)}};
    },
  });

  register('member.wallet.get', {
    description: 'Consulta saldo e movimentações da carteira do membro pelo WhatsApp vinculado.',
    handler: async (args) => {
      const phone = String(args?.phone || '').replace(/\D/g, '');
      if (phone.length < 10 || phone.length > 15) throw new Error('WhatsApp inválido.');
      const jid = `${phone}@s.whatsapp.net`;
      return { balance: Number(getSaldo(jid) || 0), transactions: historicoUsuario(jid, Math.max(1, Math.min(50, Number(args?.limit) || 20))).map(r => ({ id: Number(r.id), type: String(r.tipo || ''), amount: Number(r.valor || 0), balanceAfter: Number(r.saldo_apos || 0), description: String(r.descricao || ''), reference: String(r.referencia || ''), createdAt: Number(r.timestamp || 0) })) };
    },
  });


  register('owner.wallet.adjust', {
    description: 'Ajusta o saldo real de um membro pelo WhatsApp vinculado à conta.',
    dangerous: true,
    handler: async (args) => {
      const phone = String(args?.phone || '').replace(/\D/g, '');
      if (phone.length < 10 || phone.length > 15) throw new Error('WhatsApp inválido.');
      const amount = Number(args?.amount);
      if (!Number.isFinite(amount) || amount === 0 || Math.abs(amount) > 10000000) throw new Error('Valor de ajuste inválido.');
      const reason = String(args?.reason || 'Ajuste administrativo').trim().slice(0, 120) || 'Ajuste administrativo';
      const jid = `${phone}@s.whatsapp.net`;
      const ref = `admin:${Date.now()}`;
      const result = amount > 0
        ? adicionarSaldo(jid, amount, reason, ref, 'ajuste_admin')
        : removerSaldo(jid, Math.abs(amount), reason, ref, { tipo: 'ajuste_admin' });
      if (!result?.ok) throw new Error(result?.msg || 'Não foi possível ajustar o saldo.');
      const transactions = historicoUsuario(jid, 50).map(r => ({
        id: Number(r.id), type: String(r.tipo || ''), amount: Number(r.valor || 0),
        balanceAfter: Number(r.saldo_apos || 0), description: String(r.descricao || ''),
        reference: String(r.referencia || ''), createdAt: Number(r.timestamp || 0),
      }));
      return { balance: Number(getSaldo(jid) || 0), transactions };
    },
  });

  register('member.wallet.topup.create', {
    description: 'Cria uma recarga PIX para o próprio saldo do membro.',
    dangerous: true,
    handler: async (args) => criarRecargaSaldoSite({ phone: args?.phone, amount: args?.amount, checkoutRef: args?.checkoutRef }),
  });

  register('member.wallet.topup.status', {
    description: 'Confere a recarga PIX e credita o saldo uma única vez quando aprovada.',
    handler: async (args) => statusRecargaSaldoSite(String(args?.paymentId || '')),
  });

  register('member.store.buy_balance', {
    description: 'Compra/renova um plano da Rayssa usando o saldo do membro e vincula ao grupo informado.',
    dangerous: true,
    handler: async (args) => {
      const phone = String(args?.phone || '').replace(/\D/g, '');
      if (phone.length < 10 || phone.length > 15) throw new Error('WhatsApp inválido.');
      const planId = Number(args?.planId);
      const plan = getPlanosAluguel().find(p => Number(p.id) === planId);
      if (!plan) throw new Error('Plano inválido.');
      const match = String(args?.inviteLink || '').match(/chat\.whatsapp\.com\/([A-Za-z0-9_-]+)/i);
      if (!match?.[1]) throw new Error('Link de grupo inválido.');
      const conn = getSocket();
      if (!conn) throw new Error('Rayssa está offline.');
      const jid = `${phone}@s.whatsapp.net`;
      const orderId = String(args?.orderId||'');
      const product = `Aluguel ${plan.label}`;
      // Débito reservado antes de qualquer chamada ao WhatsApp. O saldo não pode
      // ser gasto por uma segunda compra enquanto a entrada está pendente.
      reservarAluguel(jid, Number(plan.precoRC), product, orderId);
      let joined, result;
      try {
        joined = await joinGroupVerified(conn, match[1]);
        result = db.transaction(() => {
          const rent = addAluguel(joined.groupJid, jid, Number(plan.horas));
          setNomeGrupo(joined.groupJid, joined.groupName);
          const payment = confirmarReservaAluguel(jid, product, orderId);
          return {...rent,...payment};
        })();
      } catch (error) {
        // Somente uma reserva pendente pode ser estornada, mesmo após repetição.
        estornarReservaAluguel(jid, orderId);
        if (joined?.newlyJoined && !getAluguel(joined.groupJid)) {
          try { await conn.groupLeave(joined.groupJid); } catch (e) { logger.warn(`[ALUGUEL] Falha ao sair após compra cancelada: ${e.message}`); }
        }
        throw error;
      }
      const {groupJid,groupName}=joined;
      try { await conn.sendMessage(groupJid, { text: `🩷 *RAYSSA MD ATIVA*\n\nPlano: *${plan.label}*\nValidade adicionada: *${plan.dias} dias*\nStatus: *ativo*` }); } catch {}
      const expiresAt = Number(result.total || 0) >= HORAS_INFINITO ? 0 : Date.now() + Math.max(0, Number(result.total || plan.horas || 0)) * 3600000;
      return { ok: true, groupName, expiresAt, plan: { id: Number(plan.id), label: String(plan.label), days: Number(plan.dias), price: Number(plan.precoRC) }, balance: Number(result.saldo || 0), renewed: Boolean(result.renovado), cashback: Number(result.cashback || 0) };
    },
  });

  register('payment.site.create', {
    description: 'Cria PIX do site usando o Mercado Pago e o preço atual do plano.',
    dangerous: true,
    handler: async (args) => criarPagamentoSite({ planoId: args?.planId, email: args?.email, checkoutRef: args?.checkoutRef }),
  });

  register('payment.site.status', {
    description: 'Consulta o status de um PIX criado pela loja do site.',
    handler: async (args) => statusPagamentoSite(String(args?.paymentId || '')),
  });

  register('payment.site.activate', {
    description: 'Após PIX aprovado, entra no grupo e ativa/renova o aluguel sem usar PV.',
    dangerous: true,
    handler: async (args) => {
      const conn = getSocket();
      if (!conn) throw new Error('Rayssa está offline.');
      setPagamentoConn(conn);
      return ativarPagamentoSite({ paymentId: args?.paymentId, inviteLink: args?.inviteLink, phone: args?.phone });
    },
  });

  register('rent.plans.list', {
    description: 'Lista os planos e preços reais usados pelo sistema de aluguel.',
    handler: async () => ({
      plans: getPlanosAluguel().map(p => ({ id: Number(p.id), days: Number(p.dias), hours: Number(p.horas), label: String(p.label), price: Number(p.precoRC) })),
    }),
  });

  register('rent.plan.price_set', {
    description: 'Altera o preço real de um plano de aluguel.',
    dangerous: true,
    handler: async (args) => {
      const id = Number(args?.id);
      const price = Number(String(args?.price ?? '').replace(',', '.'));
      if (!Number.isInteger(id) || !Number.isFinite(price) || price < 0 || price > 1000000) throw new Error('Plano ou preço inválido.');
      const updated = setPrecoPlanoAluguel(id, price);
      if (!updated) throw new Error('Plano não encontrado.');
      rentLog('plan.price_set', null, { groupName: `Plano ${updated.label}`, detail: `Preço alterado para ${updated.precoRC} RC` });
      return { plan: { id: Number(updated.id), days: Number(updated.dias), label: String(updated.label), price: Number(updated.precoRC) } };
    },
  });

  register('rent.history', {
    description: 'Lista as alterações administrativas recentes feitas nos aluguéis.',
    handler: async (args) => {
      const limit = Math.max(1, Math.min(100, Number(args?.limit) || 30));
      const rows = qRentLog?.list ? qRentLog.list.all(limit) : [];
      return { history: rows.map(r => ({
        id: Number(r.id), action: String(r.action), groupName: String(r.group_name || 'Grupo'),
        clientBefore: String(r.client_before || ''), clientAfter: String(r.client_after || ''),
        detail: String(r.detail || ''), createdAt: Number(r.created_at || 0),
      })) };
    },
  });

  register('ngl.session.get', {
    description: 'Consulta uma sessão pública NGL ativa e lista os membros do grupo para @menções.',
    handler: async (args) => getNglPublicSession(String(args?.token || '').trim()),
  });

  register('ngl.message.submit', {
    description: 'Envia uma mensagem anônima NGL para a sessão ativa.',
    dangerous: true,
    handler: async (args) => submitNgl(String(args?.token || '').trim(), String(args?.message || ''), Array.isArray(args?.mentions) ? args.mentions : []),
  });


  register('ppp.session.get', {
    description: 'Consulta uma sessão pública PPP ativa.',
    handler: async (args) => getPppPublicSession(String(args?.token || '').trim()),
  });

  register('ppp.photo.submit', {
    description: 'Publica uma foto anônima no PPP e cria a enquete Pego/Penso/Passo.',
    dangerous: true,
    handler: async (args) => submitPpp(String(args?.token || '').trim(), String(args?.imageBase64 || '')),
  });

  register('raycity.groups.list', {
    description: 'Lista grupos com o status atual da RAY CITY.',
    handler: async () => {
      const groups = await getGroups();
      const out = [];
      for (const g of groups) out.push({ token: makeToken(apiKey, g.jid, 'group'), name: g.name, participants: g.participants, enabled: await isRpgEnabled(g.jid) });
      return { groups: out };
    },
  });

  register('raycity.group.status', {
    description: 'Consulta se a RAY CITY está ativa em um grupo.',
    handler: async (args) => {
      const group = await groupByToken(args?.groupToken);
      if (!group) throw new Error('Grupo não encontrado.');
      return { groupToken: makeToken(apiKey, group.jid, 'group'), groupName: group.name, enabled: await isRpgEnabled(group.jid) };
    },
  });

  register('raycity.group.setEnabled', {
    description: 'Ativa ou desativa a RAY CITY diretamente no grupo.',
    dangerous: true,
    handler: async (args) => {
      const group = await groupByToken(args?.groupToken);
      if (!group) throw new Error('Grupo não encontrado.');
      if (typeof args?.enabled !== 'boolean') throw new Error('enabled deve ser true ou false.');
      await setRpgEnabled(group.jid, args.enabled);
      return { groupToken: makeToken(apiKey, group.jid, 'group'), groupName: group.name, enabled: args.enabled };
    },
  });

  return {
    list: () => [...actions.keys()],
    async invoke(name, args = {}, context = {}) {
      const key = String(name || '').trim();
      const action = actions.get(key);
      if (!action) throw new Error('Ação não autorizada ou indisponível.');
      if (typeof action.handler !== 'function') throw new Error('Ação sem handler.');
      return action.handler(args && typeof args === 'object' && !Array.isArray(args) ? args : {}, context);
    },
  };
}
