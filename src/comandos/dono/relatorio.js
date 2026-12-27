import os from "node:os";
import { wrapReply } from "../../nucleo/ui_visual.js";
import { box } from "../../sistemas/box.js";
import { db, listPremium, listBanned, getDonos } from "../../banco/db.js";
import { criarSessao, enviarMenuNumerico } from "../../ajudantes/sessao_escolha.js";
import { listAluguel, listAluguelClientes, listAluguelDono, countAluguel, formatarTempo } from "../../sistemas/aluguel.js";
import { totalUsuariosUnicos } from "../../sistemas/cmd_users_tracker.js";
import { totalRegistros as cmdAdmTotais, listGlobal, listGrupo } from "../../sistemas/cmd_admin.js";
import { formatarCliente, nomeDoGrupo } from "../../ajudantes/numero_exib.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — dono/relatorio.js
//   !relatorio → abre um relatório interativo (lista numérica
//   no estilo iOS) com várias abas de dados do bot.
//
//   Cada opção leva a uma nova lista/painel. Tudo dividido
//   em mensagens pequenas e organizadas.
// ════════════════════════════════════════════════════════











const SEP = "─".repeat(28);

// ── Helpers de stats puros (não falham se tabela não existe) ──
function _q(sql, args = []) { try { return db.prepare(sql).all(...args); } catch { return []; } }
function _qOne(sql, args = []) { try { return db.prepare(sql).get(...args); } catch { return null; } }
function _count(sql, args = []) { const r = _qOne(sql, args); return r ? (r.t || r.total || 0) : 0; }

function statsGerais(ctx) {
  const uptime = process.uptime();
  const memMB  = (process.memoryUsage().rss / 1024 / 1024).toFixed(1);
  const loadAv = (os.loadavg?.()[0] || 0).toFixed(2);
  return {
    uptime, memMB, loadAv,
    msgTotal:   _count("SELECT COUNT(*) as t FROM messages_log"),
    msgEnt:     _count("SELECT COUNT(*) as t FROM messages_log WHERE direction='in'"),
    msgSai:     _count("SELECT COUNT(*) as t FROM messages_log WHERE direction='out'"),
    usuarios:   _count("SELECT COUNT(*) as t FROM users"),
    donos:      getDonos().length,
    banidos:    listBanned().length,
    premium:    listPremium().length,
    notas:      _count("SELECT COUNT(*) as t FROM notas"),
    enquetes:   _count("SELECT COUNT(*) as t FROM enquetes"),
    warns:      _count("SELECT COUNT(*) as t FROM warns"),
    muted:      _count("SELECT COUNT(*) as t FROM muted"),
    antilink:   _count("SELECT COUNT(*) as t FROM antilink"),
    bv:         _count("SELECT COUNT(*) as t FROM bv") + _count("SELECT COUNT(*) as t FROM bv2"),
    despedida:  _count("SELECT COUNT(*) as t FROM despedida"),
    palavroes:  _count("SELECT COUNT(*) as t FROM palavroes"),
  };
}

function statsGrupos(ctx) {
  const grupos = _q("SELECT DISTINCT group_jid FROM group_config");
  const ativ   = _q("SELECT DISTINCT group_jid FROM activity");
  return {
    cfgUnicos: grupos.length,
    ativosUnicos: ativ.length,
    aluguelTotal: countAluguel(),
    aluguelClientes: listAluguelClientes().length,
    aluguelDono: listAluguelDono().length,
  };
}

function statsAluguel() {
  const list = listAluguel();
  const ativos    = list.filter(r => r.horas > 0).length;
  const expirados = list.filter(r => r.horas <= 0).length;
  const cortesia  = list.filter(r => r.cortesia).length;
  const dono      = list.filter(r => r.dono).length;
  const cli       = list.filter(r => !r.dono).length;
  return { total: list.length, ativos, expirados, cortesia, dono, cli, list };
}

function statsComandos() {
  const total = _count("SELECT SUM(total) as t FROM cmd_usage");
  const top   = _q("SELECT cmd, total FROM cmd_usage ORDER BY total DESC LIMIT 10");
  const distintos = _count("SELECT COUNT(*) as t FROM cmd_usage");
  return { total, top, distintos };
}

// ════════════ Painéis ════════════
async function painelGeral(ctx) {
  const s = statsGerais(ctx);
  const min = Math.floor(s.uptime / 60);
  const txt = box("📊 RELATÓRIO — RESUMO GERAL", [
    `🩷 Bot: online há *${min} min*`,
    `🧠 RAM: ${s.memMB} MB · load ${s.loadAv}`,
    SEP,
    `👥 Usuários cadastrados: *${s.usuarios}*`,
    `⭐ Donos: ${s.donos} · 🚫 Banidos: ${s.banidos}`,
    `💎 Premium: ${s.premium}`,
    SEP,
    `✉️ Mensagens logadas: *${s.msgTotal}*`,
    `↳ entradas: ${s.msgEnt} · saídas: ${s.msgSai}`,
    SEP,
    `📝 Notas: ${s.notas} · 🗳 Enquetes: ${s.enquetes}`,
    `⚠️ Warns: ${s.warns} · 🔇 Muted: ${s.muted}`,
  ]);
  await ctx.reply(wrapReply(txt));
}

async function painelGrupos(ctx) {
  const s = statsGrupos(ctx);
  const txt = box("👥 RELATÓRIO — GRUPOS", [
    `📍 Grupos com configuração: *${s.cfgUnicos}*`,
    `📈 Grupos com atividade: *${s.ativosUnicos}*`,
    SEP,
    `🏠 Aluguel — total no banco: ${s.aluguelTotal}`,
    `↳ Clientes: ${s.aluguelClientes}`,
    `↳ Dono:     ${s.aluguelDono}`,
  ]);
  await ctx.reply(wrapReply(txt));
}

async function painelFiltros(ctx) {
  const s = statsGerais(ctx);
  const txt = box("🛡 RELATÓRIO — FILTROS / PROTEÇÕES", [
    `🚫 Antilink (grupos): ${s.antilink}`,
    `🤬 Palavrões cadastrados: ${s.palavroes}`,
    `👋 BV configurados: ${s.bv}`,
    `🚪 Despedida configurada: ${s.despedida}`,
    `🔇 Pessoas mutadas: ${s.muted}`,
    `⚠️ Warns aplicados: ${s.warns}`,
  ]);
  await ctx.reply(wrapReply(txt));
}

async function painelAluguel(ctx) {
  const s = statsAluguel();
  const proximos = [...s.list].filter(r => r.horas > 0).sort((a, b) => a.horas - b.horas).slice(0, 5);
  const mentions = [];
  const linhasProx = proximos.map((r, i) => {
    const fc = formatarCliente(r.cliente, { vazio: "_(dono)_" });
    if (fc.mention) mentions.push(fc.mention);
    return `*${i + 1}.* ${nomeDoGrupo(r.group_jid, r.nome_grupo)}\n   ⏳ ${formatarTempo(r.horas)} · 👤 ${fc.linha}`;
  });

  const txt = box("🏠 RELATÓRIO — ALUGUEL", [
    `📦 Total no banco: *${s.total}*`,
    `✅ Ativos: ${s.ativos} · ❌ Expirados: ${s.expirados}`,
    `🎁 Cortesia: ${s.cortesia}`,
    `👤 Clientes: ${s.cli} · 👑 Dono: ${s.dono}`,
    SEP,
    `⏰ *Próximos a expirar (Top 5)*`,
    ...(linhasProx.length ? linhasProx : ["_Sem aluguéis ativos._"]),
  ]);
  await ctx.reply(wrapReply(txt), { mentions });
}

async function painelComandos(ctx) {
  const c = statsComandos();
  const usuariosUnicos = totalUsuariosUnicos();
  const cmdAdm = cmdAdmTotais();
  const linhas = c.top.map((r, i) => `*${i + 1}.* !${r.cmd} — ${r.total} usos`);
  const txt = box("🤖 RELATÓRIO — COMANDOS", [
    `📊 Comandos executados (total): *${c.total}*`,
    `🔢 Comandos distintos usados: *${c.distintos}*`,
    `👤 Usuários únicos que já usaram algum cmd: *${usuariosUnicos}*`,
    `   _(apenas a quantidade — nenhum dado pessoal)_`,
    SEP,
    `🔒 Restritos globais: ${cmdAdm.global}`,
    `🔒 Restritos por grupo: ${cmdAdm.grupos}`,
    SEP,
    `🏆 *Top 10 mais usados:*`,
    ...(linhas.length ? linhas : ["_Nenhum comando registrado ainda._"]),
  ]);
  await ctx.reply(wrapReply(txt));
}

async function painelVip(ctx) {
  const prem = listPremium();
  const bn   = listBanned();
  const linhasPrem = prem.slice(0, 10).map((p, i) => {
    const fc = formatarCliente(p.number);
    return `*${i + 1}.* ${fc.linha}`;
  });
  const linhasBan = bn.slice(0, 10).map((b, i) => {
    const fc = formatarCliente(b.number);
    return `*${i + 1}.* ${fc.linha}${b.motivo ? ` — _${b.motivo}_` : ""}`;
  });
  const mentions = [];
  for (const p of prem.slice(0, 10)) {
    const m = formatarCliente(p.number).mention; if (m && !m.includes("@lid")) mentions.push(m);
  }
  for (const b of bn.slice(0, 10)) {
    const m = formatarCliente(b.number).mention; if (m && !m.includes("@lid")) mentions.push(m);
  }
  const txt = box("💎 RELATÓRIO — VIP / BAN", [
    `💎 Premium ativos: *${prem.length}*`,
    `🚫 Banidos globais: *${bn.length}*`,
    SEP,
    `*Top 10 Premium:*`,
    ...(linhasPrem.length ? linhasPrem : ["_Nenhum._"]),
    SEP,
    `*Top 10 Banidos:*`,
    ...(linhasBan.length ? linhasBan : ["_Nenhum._"]),
  ]);
  await ctx.reply(wrapReply(txt), { mentions });
}

async function painelInteracoes(ctx) {
  const s = statsGerais(ctx);
  const txt = box("📝 RELATÓRIO — INTERAÇÕES", [
    `✉️ Mensagens logadas: *${s.msgTotal}*`,
    `↳ entradas: ${s.msgEnt}`,
    `↳ saídas:   ${s.msgSai}`,
    SEP,
    `📝 Notas:    ${s.notas}`,
    `🗳 Enquetes: ${s.enquetes}`,
    `⚠️ Warns:    ${s.warns}`,
    `🔇 Muted:    ${s.muted}`,
  ]);
  await ctx.reply(wrapReply(txt));
}

const OPCOES = [
  { label: "📊 Resumo geral",       fn: painelGeral },
  { label: "👥 Grupos",              fn: painelGrupos },
  { label: "🏠 Aluguel",             fn: painelAluguel },
  { label: "🤖 Comandos / uso",      fn: painelComandos },
  { label: "💎 VIP & Banidos",       fn: painelVip },
  { label: "🛡 Filtros / Proteção", fn: painelFiltros },
  { label: "📝 Interações",          fn: painelInteracoes },
];

export default {
  nome: "relatorio",
  aliases: ["report", "stats", "dados"],
  apenasDono: true,

  executar: async (ctx) => {
    if (!ctx.eDono) return ctx.reply(wrapReply("👑 Este comando é exclusivo do meu dono."));

    criarSessao(ctx, {
      id: "relatorio",
      opcoes: OPCOES,
      tempoMs: 3 * 60_000,
      callback: async (ctxResp, opcao) => {
        try { await opcao.fn(ctxResp); }
        catch (e) { await ctxResp.reply(wrapReply(`🩷 Falha ao gerar painel: ${e?.message || e}`)); }
        // Reabre o menu após mostrar o painel
        setTimeout(() => {
          enviarMenuNumerico(ctxResp, {
            titulo: "RELATÓRIO",
            emoji:  "📈",
            header: "Escolha o próximo painel:",
            opcoes: OPCOES,
            tempo:  180,
          }).catch(() => {});
          criarSessao(ctxResp, {
            id: "relatorio",
            opcoes: OPCOES,
            tempoMs: 3 * 60_000,
            callback: _cb,
          });
        }, 600);
      },
    });

    await enviarMenuNumerico(ctx, {
      titulo: "RELATÓRIO COMPLETO",
      emoji:  "📈",
      header: "Painéis disponíveis (3 min p/ responder)",
      opcoes: OPCOES,
      tempo:  180,
    });
  },
};

// expõe callback pra reuso interno do setTimeout acima
const _cb = async (ctxResp, opcao) => {
  try { await opcao.fn(ctxResp); }
  catch (e) { await ctxResp.reply(wrapReply(`🩷 Falha ao gerar painel: ${e?.message || e}`)); }
};
export { _cb };
