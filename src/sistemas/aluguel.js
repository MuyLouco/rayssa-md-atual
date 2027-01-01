import { db } from "../banco/db.js";
import { logger } from "../ferramentas/logger.js";
import * as saldo from "./saldo.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — sistemas/aluguel.js  (REFATORADO)
//
//   Mudanças desta versão:
//     • addAluguel() / addAluguelDono() agora RENOVAM
//       (soma horas) se o grupo já tem plano; respeita
//       infinito. Retornam { renovado, infinito,
//       transferido, total } para a UI exibir info correta.
//     • transferirCliente(jid, num) — troca o número
//       assinante mantendo o tempo restante.
//     • listarPlanosDoUsuario(userJid) — para o fluxo de
//       PV (renovar/novo grupo/cancelar).
//     • cancelarTodosPlanosUsuario() — encerra todos os
//       aluguéis ativos do número.
//     • tickAluguel() agora DELETA a linha quando o
//       plano expira (evita "fantasma" com horas<=0).
// ════════════════════════════════════════════════════════

const SUPORTE_NUM = String(process.env.SUPORTE_NUM || "559991412263").replace(/\D/g, "");
const MOEDA_ABREV = "RC";
const MOEDA_EMOJI = "🪙";
const CHAVES_CONFIG_ALUGUEL = {
  pvBoasVindas: "aluguel_pv_boas_vindas",
  pvRodape: "aluguel_pv_rodape",
  botoesPv: "aluguel_botoes_pv",
  botoesPlanos: "aluguel_botoes_planos",
  botoesPvItens: {
    planos: "aluguel_btn_pv_planos",
    alugar: "aluguel_btn_pv_alugar",
    cortesia: "aluguel_btn_pv_cortesia",
    recarga: "aluguel_btn_pv_recarga",
    vip: "aluguel_btn_pv_vip",
    vipgp: "aluguel_btn_pv_vipgp",
    saldo: "aluguel_btn_pv_saldo",
  },
};
const CHAVES_CONFIG_ALUGUEL_VALIDAS = new Set([
  CHAVES_CONFIG_ALUGUEL.pvBoasVindas,
  CHAVES_CONFIG_ALUGUEL.pvRodape,
  CHAVES_CONFIG_ALUGUEL.botoesPv,
  CHAVES_CONFIG_ALUGUEL.botoesPlanos,
  ...Object.values(CHAVES_CONFIG_ALUGUEL.botoesPvItens),
]);

// ── PLANOS ┣━━━━━━━━━━━━━━
const PLANOS_BASE = [
  { id: 1, dias: 7,   horas: 168,  label: "7 dias",   precoRC: 6.50  },
  { id: 2, dias: 15,  horas: 360,  label: "15 dias",  precoRC: 13.00 },
  { id: 3, dias: 30,  horas: 720,  label: "30 dias",  precoRC: 24.91 },
  { id: 4, dias: 45,  horas: 1080, label: "45 dias",  precoRC: 35.74 },
  { id: 5, dias: 50,  horas: 1200, label: "50 dias",  precoRC: 38.99 },
  { id: 6, dias: 60,  horas: 1440, label: "60 dias",  precoRC: 45.49 },
  { id: 7, dias: 90,  horas: 2160, label: "90 dias",  precoRC: 64.98 },
  { id: 8, dias: 120, horas: 2880, label: "120 dias", precoRC: 84.48 },
];

const PLANOS = PLANOS_BASE.map((base) => montarPlano(base));

function _cfgKeyPlano(id) { return `aluguel_plano_${id}_preco`; }
function _cfgGet(key, padrao = "") {
  try { return db.prepare("SELECT value FROM config WHERE key=?").get(key)?.value ?? padrao; }
  catch { return padrao; }
}
function _cfgSet(key, value) {
  db.prepare("INSERT OR REPLACE INTO config(key,value) VALUES(?,?)").run(key, String(value));
}
function montarPlano(base) {
  const salvo = Number(String(_cfgGet(_cfgKeyPlano(base.id), base.precoRC)).replace(",", "."));
  const precoRC = Number.isFinite(salvo) && salvo >= 0 ? salvo : base.precoRC;
  return { ...base, precoRC, valor: precoRC, preco: `${precoRC} ${MOEDA_ABREV}` };
}
function recarregarPlanos() {
  PLANOS.splice(0, PLANOS.length, ...PLANOS_BASE.map((base) => montarPlano(base)));
}
function getPlanosAluguel() {
  recarregarPlanos();
  return PLANOS;
}
function getPlanosTexto() {
  return getPlanosAluguel()
    .map(p => `⚡ ${p.label} — ${MOEDA_EMOJI} ${p.precoRC} ${MOEDA_ABREV}`)
    .join("\n");
}
function setPrecoPlanoAluguel(id, preco) {
  const plano = PLANOS_BASE.find(p => p.id === Number(id));
  const valor = Number(String(preco).replace(",", "."));
  if (!plano || !Number.isFinite(valor) || valor < 0) return null;
  _cfgSet(_cfgKeyPlano(plano.id), valor);
  recarregarPlanos();
  return PLANOS.find(p => p.id === plano.id) || null;
}
function getConfigAluguel(key, padrao = "") {
  return _cfgGet(key, padrao);
}
function setConfigAluguel(key, value) {
  if (!CHAVES_CONFIG_ALUGUEL_VALIDAS.has(key)) return false;
  _cfgSet(key, String(value || "").slice(0, 3000));
  return true;
}

const PLANOS_TEXTO = getPlanosTexto();

// ── TABELAS ┣━━━━━━━━━━━━━━
db.exec(`
  CREATE TABLE IF NOT EXISTS aluguel (
    group_jid  TEXT    PRIMARY KEY,
    cliente    TEXT    NOT NULL DEFAULT '',
    nome_grupo TEXT    NOT NULL DEFAULT '',
    horas      INTEGER NOT NULL DEFAULT 0,
    horas_total INTEGER NOT NULL DEFAULT 0,
    cortesia   INTEGER NOT NULL DEFAULT 0,
    added_at   INTEGER NOT NULL,
    save_hora  INTEGER NOT NULL DEFAULT 0,
    save_dia   INTEGER NOT NULL DEFAULT 0
  );
`);
try {
  const cols = db.prepare("PRAGMA table_info(aluguel)").all().map(c => c.name);
  if (!cols.includes("dono")) db.exec("ALTER TABLE aluguel ADD COLUMN dono INTEGER NOT NULL DEFAULT 0");
} catch (e) { logger?.warn?.(`[ALUGUEL] migração dono: ${e.message}`); }

db.exec(`
  CREATE TABLE IF NOT EXISTS cortesia_usuarios (
    user_jid      TEXT    PRIMARY KEY,
    usado         INTEGER NOT NULL DEFAULT 0,
    autorizado    INTEGER NOT NULL DEFAULT 0,
    primeira_vez  INTEGER NOT NULL DEFAULT 0
  );
`);
try {
  const cols = db.prepare("PRAGMA table_info(cortesia_usuarios)").all().map(c => c.name);
  if (!cols.includes("primeira_vez"))
    db.exec("ALTER TABLE cortesia_usuarios ADD COLUMN primeira_vez INTEGER NOT NULL DEFAULT 0");
} catch {}

db.exec(`
  CREATE TABLE IF NOT EXISTS cortesia_grupos (
    group_jid  TEXT    PRIMARY KEY,
    user_jid   TEXT    NOT NULL DEFAULT '',
    usado_at   INTEGER NOT NULL DEFAULT 0
  );
`);

// Limpeza inicial: remove linhas fantasma (horas<=0) que possam ter sobrado
try { db.exec("DELETE FROM aluguel WHERE horas <= 0"); } catch {}

// ── SESSÕES DE LINK ┣━━━━━━━━━━━━━━
const _sessaoLink = new Map();
const LINK_TIMEOUT_MS     = 5 * 60_000;
const LINK_MAX_TENTATIVAS = 5;

function iniciarSessaoLink(userJid, dados) {
  _sessaoLink.set(userJid, { ...dados, tentativas: 0, expiresAt: Date.now() + LINK_TIMEOUT_MS });
}
function getSessaoLink(userJid) {
  const s = _sessaoLink.get(userJid);
  if (!s) return null;
  if (Date.now() > s.expiresAt) { _sessaoLink.delete(userJid); return null; }
  return s;
}
function incrementarTentativa(userJid) {
  const s = _sessaoLink.get(userJid);
  if (!s) return 0;
  s.tentativas += 1;
  if (s.tentativas >= LINK_MAX_TENTATIVAS) { _sessaoLink.delete(userJid); return -1; }
  return s.tentativas;
}
function encerrarSessaoLink(userJid) { _sessaoLink.delete(userJid); }

const HORAS_INFINITO = 999999;
const _now  = () => Math.floor(Date.now() / 1000);
const _hora = () => new Date().getHours();
const _dia  = () => new Date().getDate();

// ── QUERIES ┣━━━━━━━━━━━━━━
const Q = {
  get:      db.prepare("SELECT * FROM aluguel WHERE group_jid=?"),
  list:     db.prepare("SELECT * FROM aluguel WHERE horas > 0 ORDER BY dono ASC, added_at ASC"),
  listAll:  db.prepare("SELECT * FROM aluguel ORDER BY dono ASC, added_at ASC"),
  listCli:  db.prepare("SELECT * FROM aluguel WHERE dono=0 AND horas > 0 ORDER BY added_at ASC"),
  listDono: db.prepare("SELECT * FROM aluguel WHERE dono=1 AND horas > 0 ORDER BY added_at ASC"),
  setNome:  db.prepare("UPDATE aluguel SET nome_grupo=? WHERE group_jid=?"),
  decHora:  db.prepare("UPDATE aluguel SET horas=horas-1, save_hora=? WHERE group_jid=?"),
  decDia:   db.prepare("UPDATE aluguel SET horas=horas-24, save_dia=?, save_hora=? WHERE group_jid=?"),
  del:      db.prepare("DELETE FROM aluguel WHERE group_jid=?"),
  delCliente: db.prepare("DELETE FROM aluguel WHERE cliente=?"),
  tirar:    db.prepare("UPDATE aluguel SET horas=MAX(0,horas-?) WHERE group_jid=?"),
  count:    db.prepare("SELECT COUNT(*) as t FROM aluguel WHERE horas > 0"),

  setCliente:  db.prepare("UPDATE aluguel SET cliente=? WHERE group_jid=?"),
  setClienteTipo: db.prepare("UPDATE aluguel SET cliente=?, dono=0, cortesia=0 WHERE group_jid=?"),
  setDonoTipo: db.prepare("UPDATE aluguel SET cliente='', dono=1, cortesia=0 WHERE group_jid=?"),
  moveGrupo: db.prepare("UPDATE aluguel SET group_jid=?, nome_grupo=? WHERE group_jid=?"),
  setInfinito: db.prepare("UPDATE aluguel SET horas=999999, horas_total=999999, cortesia=0, dono=?, cliente=?, added_at=?, save_hora=?, save_dia=? WHERE group_jid=?"),
  addHoras:    db.prepare("UPDATE aluguel SET horas=horas+?, horas_total=horas_total+?, cliente=?, cortesia=0, dono=?, save_hora=?, save_dia=? WHERE group_jid=?"),
  insertNovo:  db.prepare("INSERT INTO aluguel(group_jid,cliente,nome_grupo,horas,horas_total,cortesia,added_at,save_hora,save_dia,dono) VALUES(?,?,?,?,?,0,?,?,?,?)"),
  byCliente:   db.prepare("SELECT * FROM aluguel WHERE cliente=? AND horas > 0 ORDER BY added_at ASC"),

  getCortUser:    db.prepare("SELECT * FROM cortesia_usuarios WHERE user_jid=?"),
  upsertCortUser: db.prepare(`
    INSERT INTO cortesia_usuarios(user_jid,usado,autorizado,primeira_vez) VALUES(?,?,?,?)
    ON CONFLICT(user_jid) DO UPDATE SET usado=excluded.usado, autorizado=excluded.autorizado, primeira_vez=excluded.primeira_vez
  `),
  getCortGrupo:   db.prepare("SELECT * FROM cortesia_grupos WHERE group_jid=?"),
  setCortGrupo:   db.prepare(`
    INSERT INTO cortesia_grupos(group_jid, user_jid, usado_at) VALUES(?,?,?)
    ON CONFLICT(group_jid) DO NOTHING
  `),
};

// ── PÚBLICAS ┣━━━━━━━━━━━━━━
function getAluguel(jid)        { const r = Q.get.get(jid); return (r && r.horas > 0) ? r : null; }
function getAluguelRaw(jid)     { return Q.get.get(jid) || null; }
function isAlugado(jid)         { const r = Q.get.get(jid); return !!(r && r.horas > 0); }
function isCortesia(jid)        { const r = Q.get.get(jid); return !!(r && r.cortesia && r.horas > 0); }
function isDonoAluguel(jid)     { const r = Q.get.get(jid); return !!(r && r.dono && r.horas > 0); }
function listAluguel()          { return Q.list.all(); }
function listAluguelClientes()  { return Q.listCli.all(); }
function listAluguelDono()      { return Q.listDono.all(); }
function countAluguel()         { return Q.count.get().t; }
function isGrupoComPlanoAtivo(jid) { const r = Q.get.get(jid); return !!(r && r.horas > 0); }

// Lista todos os planos ativos cujo cliente bate com o usuário (aceita JID/num/@lid)
function listarPlanosDoUsuario(userJid) {
  const num = _normCliente(userJid);
  if (!num) return [];
  const variantes = [num, `${num}@s.whatsapp.net`, userJid];
  const seen = new Set();
  const out  = [];
  for (const v of variantes) {
    for (const r of Q.byCliente.all(v)) {
      if (!seen.has(r.group_jid)) { seen.add(r.group_jid); out.push(r); }
    }
  }
  return out;
}

// Cancela todos os planos ativos cujo cliente bate com o usuário
function cancelarTodosPlanosUsuario(userJid) {
  const planos = listarPlanosDoUsuario(userJid);
  for (const r of planos) Q.del.run(r.group_jid);
  return planos.map(r => r.group_jid);
}

// ── CORTESIA USUÁRIO ┣━━━━━━━━━━━━━━
function podeCortesia(userJid) {
  const r = Q.getCortUser.get(userJid);
  if (!r) return true;
  if (r.usado && !r.autorizado) return false;
  return true;
}
function podeUsarPrimeiraVez(userJid) {
  const r = Q.getCortUser.get(userJid);
  return !r || !r.primeira_vez;
}
function marcarPrimeiraVez(userJid) {
  const r = Q.getCortUser.get(userJid);
  Q.upsertCortUser.run(userJid, r?.usado || 0, r?.autorizado || 0, 1);
}
function markCortesiaUsada(userJid) {
  const r = Q.getCortUser.get(userJid);
  Q.upsertCortUser.run(userJid, 1, 0, r?.primeira_vez || 0);
}
function autorizarNovaCortesia(userJid) {
  const r = Q.getCortUser.get(userJid);
  Q.upsertCortUser.run(userJid, r?.usado || 0, 1, r?.primeira_vez || 0);
}
function grupoPodeCortesia(groupJid)            { return !Q.getCortGrupo.get(groupJid); }
function marcarCortesiaGrupo(groupJid, userJid) { Q.setCortGrupo.run(groupJid, userJid, _now()); }

// ── ALUGUEL: registro ┣━━━━━━━━━━━━━━
function _normCliente(v) {
  if (!v) return "";
  const s = String(v).trim();
  if (s.endsWith("@lid")) return s;
  const num = s.split("@")[0].split(":")[0].replace(/\D/g, "");
  if (num.length < 8 || num.length > 15) return "";
  return num;
}

/**
 * Adiciona/renova aluguel de CLIENTE.
 *   • Se grupo não tem plano → cria.
 *   • Se já tem e for infinito → mantém infinito; transfere cliente se mudou.
 *   • Se já tem e o novo plano for infinito → vira infinito (cliente atualiza).
 *   • Caso contrário → soma horas; transfere cliente se mudou.
 *
 * Retorna: { renovado, infinito, transferido, total, anteriorCliente }
 */
function addAluguel(jid, cliente, horas) {
  const cli = _normCliente(cliente);
  const prev = Q.get.get(jid);
  const horaA = _hora(), diaA = _dia(), nowA = _now();

  if (!prev || prev.horas <= 0) {
    if (prev) Q.del.run(jid); // limpa fantasma
    Q.insertNovo.run(jid, cli, "", horas, horas, nowA, horaA, diaA, 0);
    return { renovado: false, infinito: horas >= HORAS_INFINITO, transferido: false, total: horas, anteriorCliente: "" };
  }
  if (prev.horas >= HORAS_INFINITO) {
    const trocou = !!cli && cli !== prev.cliente;
    if (trocou) Q.setCliente.run(cli, jid);
    return { renovado: true, infinito: true, transferido: trocou, total: HORAS_INFINITO, anteriorCliente: prev.cliente };
  }
  if (horas >= HORAS_INFINITO) {
    Q.setInfinito.run(0, cli || prev.cliente, nowA, horaA, diaA, jid);
    return { renovado: true, infinito: true, transferido: !!cli && cli !== prev.cliente, total: HORAS_INFINITO, anteriorCliente: prev.cliente };
  }
  Q.addHoras.run(horas, horas, cli || prev.cliente, 0, horaA, diaA, jid);
  return { renovado: true, infinito: false, transferido: !!cli && cli !== prev.cliente, total: prev.horas + horas, anteriorCliente: prev.cliente };
}

/**
 * Adiciona/renova aluguel do DONO (sem cliente).
 */
function addAluguelDono(jid, horas) {
  const prev = Q.get.get(jid);
  const horaA = _hora(), diaA = _dia(), nowA = _now();

  if (!prev || prev.horas <= 0) {
    if (prev) Q.del.run(jid);
    Q.insertNovo.run(jid, "", "", horas, horas, nowA, horaA, diaA, 1);
    return { renovado: false, infinito: horas >= HORAS_INFINITO, total: horas, eraCliente: false };
  }
  const eraCliente = !prev.dono;
  if (prev.horas >= HORAS_INFINITO) {
    // já é infinito do dono ou cliente; converte para dono se necessário
    if (eraCliente) Q.setInfinito.run(1, "", nowA, horaA, diaA, jid);
    return { renovado: true, infinito: true, total: HORAS_INFINITO, eraCliente };
  }
  if (horas >= HORAS_INFINITO) {
    Q.setInfinito.run(1, "", nowA, horaA, diaA, jid);
    return { renovado: true, infinito: true, total: HORAS_INFINITO, eraCliente };
  }
  Q.addHoras.run(horas, horas, "", 1, horaA, diaA, jid);
  return { renovado: true, infinito: false, total: prev.horas + horas, eraCliente };
}

function addCortesia(jid, horas = 72) {
  const prev = Q.get.get(jid);
  if (prev && prev.horas > 0) return; // não duplica
  if (prev) Q.del.run(jid);
  Q.insertNovo.run(jid, "", "", horas, horas, _now(), _hora(), _dia(), 0);
  // marca como cortesia
  db.prepare("UPDATE aluguel SET cortesia=1 WHERE group_jid=?").run(jid);
}

function tirarHoras(jid, horas)  { Q.tirar.run(horas, jid); const r = Q.get.get(jid); if (r && r.horas <= 0) Q.del.run(jid); }
function delAluguel(jid)         { Q.del.run(jid); }
function setNomeGrupo(jid, nome) { Q.setNome.run(nome || "", jid); }

/**
 * Troca o número do cliente de um aluguel (sem mexer no tempo).
 * Retorna { ok, anterior, novo } ou { ok:false, msg }.
 */
function transferirCliente(jid, novoCliente) {
  const cli = _normCliente(novoCliente);
  if (!cli) return { ok: false, msg: "Número inválido" };
  const r = Q.get.get(jid);
  if (!r || r.horas <= 0) return { ok: false, msg: "Grupo sem aluguel ativo" };
  if (r.dono) return { ok: false, msg: "Aluguel do dono não tem cliente para transferir" };
  const anterior = r.cliente || "";
  Q.setCliente.run(cli, jid);
  return { ok: true, anterior, novo: cli };
}

/**
 * Define/troca o cliente de qualquer aluguel ativo, inclusive convertendo
 * um aluguel administrativo do dono para aluguel de cliente.
 */
function definirClienteAluguel(jid, novoCliente) {
  const cli = _normCliente(novoCliente);
  if (!cli) return { ok: false, msg: "Número inválido" };
  const r = Q.get.get(jid);
  if (!r || r.horas <= 0) return { ok: false, msg: "Grupo sem aluguel ativo" };
  const anterior = r.cliente || "";
  const eraDono = Boolean(r.dono);
  Q.setClienteTipo.run(cli, jid);
  return { ok: true, anterior, novo: cli, eraDono };
}

/** Converte um aluguel ativo para aluguel administrativo do dono. */
function definirDonoAluguel(jid) {
  const r = Q.get.get(jid);
  if (!r || r.horas <= 0) return { ok: false, msg: "Grupo sem aluguel ativo" };
  const anterior = r.cliente || "";
  Q.setDonoTipo.run(jid);
  return { ok: true, anterior };
}

/** Move o registro de aluguel para outro grupo em que a Rayssa já esteja. */
function transferirGrupoAluguel(jidAtual, novoJid, novoNome = "") {
  const atual = String(jidAtual || "").trim();
  const destino = String(novoJid || "").trim();
  if (!atual || !destino || !destino.endsWith("@g.us")) return { ok: false, msg: "Grupo de destino inválido" };
  const r = Q.get.get(atual);
  if (!r || r.horas <= 0) return { ok: false, msg: "Grupo sem aluguel ativo" };
  if (atual === destino) return { ok: true, anterior: atual, novo: destino, nome: r.nome_grupo || novoNome || "" };
  const existente = Q.get.get(destino);
  if (existente && existente.horas > 0) return { ok: false, msg: "O grupo de destino já possui aluguel ativo" };
  const tx = db.transaction(() => {
    if (existente) Q.del.run(destino);
    Q.moveGrupo.run(destino, String(novoNome || r.nome_grupo || "").slice(0, 160), atual);
  });
  tx();
  return { ok: true, anterior: atual, novo: destino, nome: String(novoNome || r.nome_grupo || "") };
}

// ── TICK ┣━━━━━━━━━━━━━━
function tickAluguel() {
  const horaAtual = _hora(), diaAtual = _dia();
  const expirados = [];
  for (const r of Q.listAll.all()) {
    if (r.horas <= 0) { expirados.push(r.group_jid); Q.del.run(r.group_jid); continue; }
    if (r.horas >= HORAS_INFINITO) continue;
    if (r.horas >= 48) {
      if (r.save_dia !== diaAtual) {
        Q.decDia.run(diaAtual, horaAtual, r.group_jid);
        if (r.horas - 24 <= 0) { expirados.push(r.group_jid); Q.del.run(r.group_jid); }
      }
    } else {
      if (r.save_hora !== horaAtual) {
        Q.decHora.run(horaAtual, r.group_jid);
        if (r.horas - 1 <= 0) { expirados.push(r.group_jid); Q.del.run(r.group_jid); }
      }
    }
  }
  return expirados;
}

// ── FORMATADORES ┣━━━━━━━━━━━━━━
function formatarTempo(horas) {
  if (horas >= HORAS_INFINITO) return "∞ Infinito";
  if (horas <= 0) return "expirado";
  if (horas < 24) return `${horas}h`;
  const dias = Math.floor(horas / 24), sobra = horas % 24;
  return sobra > 0 ? `${dias}d ${sobra}h` : `${dias} dia${dias !== 1 ? "s" : ""}`;
}
function formatarTempoDetalhado(horas) {
  if (horas >= HORAS_INFINITO) return "∞ Infinito";
  if (horas <= 0) return "⚠️ expirado";
  const totalMin = Math.round(horas * 60);
  const dias = Math.floor(totalMin / 1440), resto = totalMin % 1440;
  const hrs  = Math.floor(resto / 60), mins = resto % 60;
  const parts = [];
  if (dias) parts.push(`${dias}d`);
  if (hrs)  parts.push(`${hrs}h`);
  if (mins) parts.push(`${mins}m`);
  return parts.join(" ") || "< 1m";
}

const _lastList = new Map();
function setLastList(userJid, scope, items) {
  _lastList.set(userJid, { scope, items: items.map(r => r.group_jid), at: Date.now() });
}
function getLastList(userJid) { return _lastList.get(userJid) || null; }

// =====================================================================
//  COMPRA via SALDO  (Raycoin)
// =====================================================================
function comprarAluguel(userJid, groupJid, planoId) {
  return db.transaction(() => {
  const plano = getPlanosAluguel().find(p => p.id === Number(planoId));
  if (!plano) return { ok: false, msg: "Plano de aluguel inválido" };

  const pago = saldo.pagarComSaldo(
    userJid, plano.precoRC,
    `Aluguel ${plano.label}`, `aluguel:${plano.id}:${groupJid}`,
  );
  if (!pago.ok) return pago;

  const r = addAluguel(groupJid, userJid, plano.horas);

  return {
    ok: true,
    msg: r.renovado
      ? `Plano ${plano.label} adicionado (${r.transferido ? "novo assinante" : "renovação"})`
      : `Aluguel de ${plano.label} ativado!`,
    plano, horas: plano.horas,
    saldo:         pago.saldo,
    cashback:      pago.cashback || 0,
    novosCortesia: pago.novosCortesia || 0,
    tier:          pago.tier || null,
    renovado:      r.renovado,
    transferido:   r.transferido,
    total:         r.total,
  };
  })();
}

function usarCreditoCortesia(userJid, groupJid, horas = 24) {
  if (isGrupoComPlanoAtivo(groupJid)) return { ok: false, msg: "Este grupo já tem um aluguel ativo" };
  if (saldo.getCortesiaCreditos(userJid) <= 0) return { ok: false, msg: "Você não tem créditos de cortesia. Compre/recarregue para ganhar." };
  if (!saldo.consumirCortesia(userJid)) return { ok: false, msg: "Falha ao consumir cortesia" };
  addCortesia(groupJid, horas);
  return { ok: true, msg: `Cortesia de ${horas}h ativada!`, horas };
}

export {
  PLANOS, PLANOS_TEXTO, HORAS_INFINITO, SUPORTE_NUM,
  getPlanosAluguel, getPlanosTexto, setPrecoPlanoAluguel,
  CHAVES_CONFIG_ALUGUEL, getConfigAluguel, setConfigAluguel,
  getAluguel, getAluguelRaw, isAlugado, isCortesia, isDonoAluguel, isGrupoComPlanoAtivo,
  listAluguel, listAluguelClientes, listAluguelDono, countAluguel,
  addAluguel, addAluguelDono, addCortesia, tirarHoras, delAluguel, setNomeGrupo,
  transferirCliente, definirClienteAluguel, definirDonoAluguel, transferirGrupoAluguel, listarPlanosDoUsuario, cancelarTodosPlanosUsuario,
  tickAluguel, formatarTempo, formatarTempoDetalhado,
  podeCortesia, markCortesiaUsada, autorizarNovaCortesia, podeUsarPrimeiraVez, marcarPrimeiraVez,
  grupoPodeCortesia, marcarCortesiaGrupo,
  iniciarSessaoLink, getSessaoLink, incrementarTentativa, encerrarSessaoLink,
  LINK_TIMEOUT_MS, LINK_MAX_TENTATIVAS,
  setLastList, getLastList,
  comprarAluguel, usarCreditoCortesia,
};

const aluguelApi = {
  PLANOS, PLANOS_TEXTO, HORAS_INFINITO, SUPORTE_NUM,
  getPlanosAluguel, getPlanosTexto, setPrecoPlanoAluguel,
  CHAVES_CONFIG_ALUGUEL, getConfigAluguel, setConfigAluguel,
  getAluguel, getAluguelRaw, isAlugado, isCortesia, isDonoAluguel, isGrupoComPlanoAtivo,
  listAluguel, listAluguelClientes, listAluguelDono, countAluguel,
  addAluguel, addAluguelDono, addCortesia, tirarHoras, delAluguel, setNomeGrupo,
  transferirCliente, definirClienteAluguel, definirDonoAluguel, transferirGrupoAluguel, listarPlanosDoUsuario, cancelarTodosPlanosUsuario,
  tickAluguel, formatarTempo, formatarTempoDetalhado,
  podeCortesia, markCortesiaUsada, autorizarNovaCortesia, podeUsarPrimeiraVez, marcarPrimeiraVez,
  grupoPodeCortesia, marcarCortesiaGrupo,
  iniciarSessaoLink, getSessaoLink, incrementarTentativa, encerrarSessaoLink,
  LINK_TIMEOUT_MS, LINK_MAX_TENTATIVAS,
  setLastList, getLastList,
  comprarAluguel, usarCreditoCortesia,
};
export default aluguelApi;
