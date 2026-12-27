import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { db, countWarns, isPremium, getMsgStats } from "../../../banco/db.js";
import { formatDate } from "../../../ferramentas/utils.js";
import { painel } from "../../../ajudantes/visual.js";


// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/info/me.js
//   Visual System v5.0 (WA-safe)
// ════════════════════════════════════════════════════════





let Q;
function queries() {
  if (Q) return Q;
  Q = {
    totalMsgs:      db.prepare(`SELECT COUNT(*) AS t FROM messages_log WHERE user_id=? AND direction='in'`),
    primeiraMsg:    db.prepare(`SELECT MIN(timestamp) AS t FROM messages_log WHERE user_id=? AND direction='in'`),
    ultimaMsg:      db.prepare(`SELECT MAX(timestamp) AS t FROM messages_log WHERE user_id=? AND direction='in'`),
    msgsSemanAtual: db.prepare(`SELECT COUNT(*) AS t FROM messages_log WHERE user_id=? AND direction='in' AND timestamp >= ?`),
    msgsSemanAnt:   db.prepare(`SELECT COUNT(*) AS t FROM messages_log WHERE user_id=? AND direction='in' AND timestamp >= ? AND timestamp < ?`),
    actGlobal:      db.prepare(`SELECT type, SUM(total) AS t FROM activity WHERE number=? GROUP BY type`),
    actGrupo:       db.prepare(`SELECT type, SUM(total) AS t FROM activity WHERE number=? AND group_jid=? GROUP BY type`),
    totalGrupo:     db.prepare(`SELECT SUM(total) AS t FROM activity WHERE number=? AND group_jid=?`),
    totalGrupos:    db.prepare(`SELECT COUNT(DISTINCT group_jid) AS t FROM activity WHERE number=?`),
    rankGrupo:      db.prepare(`SELECT number, SUM(total) AS t FROM activity WHERE group_jid=? GROUP BY number ORDER BY t DESC`),
    totalWarns:     db.prepare(`SELECT COUNT(*) AS t FROM warns WHERE number=?`),
    totalVotos:     db.prepare(`SELECT COUNT(*) AS t FROM enquete_votos WHERE number=?`),
    isMuted:        db.prepare(`SELECT 1 FROM muted WHERE group_jid=? AND number=?`),
  };
  return Q;
}

const num_ = (v) => v ?? 0;
const loc_ = (n) => Number(n).toLocaleString("pt-BR");

function tempoDesde(ts) {
  if (!ts) return "—";
  const diff = Date.now() - ts;
  const min  = Math.floor(diff / 60_000);
  const h    = Math.floor(diff / 3_600_000);
  const d    = Math.floor(diff / 86_400_000);
  const m    = Math.floor(d / 30);
  const y    = Math.floor(d / 365);
  if (diff < 60_000)     return "agora mesmo";
  if (diff < 3_600_000)  return `há ${min} min`;
  if (diff < 86_400_000) return `há ${h}h`;
  if (d < 30)            return `há ${d} dia${d > 1 ? "s" : ""}`;
  if (m < 12)            return `há ${m} ${m === 1 ? "mês" : "meses"}`;
  return `há ${y} ano${y > 1 ? "s" : ""}`;
}
function tempoAtivo(ts) {
  if (!ts) return "—";
  const d = Math.floor((Date.now() - ts) / 86_400_000);
  const m = Math.floor(d / 30);
  const y = Math.floor(d / 365);
  if (d < 1)  return "hoje";
  if (d < 30) return `${d} dia${d > 1 ? "s" : ""}`;
  if (m < 12) return `${m} ${m === 1 ? "mês" : "meses"}`;
  return `${y} ano${y > 1 ? "s" : ""}`;
}
function mediaPorDia(total, ts) {
  if (!ts || !total) return 0;
  const dias = Math.max(1, Math.floor((Date.now() - ts) / 86_400_000));
  return Math.round(total / dias);
}
function tendencia(atual, anterior) {
  if (!anterior) return "➡️ estável";
  const pct = ((atual - anterior) / anterior) * 100;
  if (pct > 10)  return `📈 crescente (+${Math.round(pct)}%)`;
  if (pct < -10) return `📉 queda (${Math.round(pct)}%)`;
  return "➡️ estável";
}
function variacao(atual, anterior) {
  if (!anterior) return "—";
  const pct = Math.round(((atual - anterior) / anterior) * 100);
  return pct >= 0 ? `+${pct}%` : `${pct}%`;
}
function maiorTipo(act) {
  const nomes = { msg: "Texto", cmd: "Comando", audio: "Áudio", fig: "Figurinha", video: "Vídeo", foto: "Foto", doc: "Documento", local: "Localização", enquete: "Enquete" };
  let max = 0, tipo = "—";
  for (const [k, v] of Object.entries(act)) if (v > max) { max = v; tipo = nomes[k] || k; }
  return tipo;
}
function cargo(ctx) {
  if (ctx.eDono)       return "👑 Dono";
  if (ctx.eAdminBot)   return "🛡️ Admin Bot";
  if (ctx.eAdminGrupo) return "⭐ Admin Grupo";
  return "👤 Membro";
}

export default {
  nome:    "me",
  aliases: ["eu", "meusdados", "meuperfil", "meuhistorico", "stats", "meuestats"],
  executar: async (ctx) => {
    const num = ctx.autorNumber;
    const q   = queries();

    const prem        = isPremium(num);
    const totalMsgs   = num_(q.totalMsgs.get(num)?.t);
    const primeiraMsg = q.primeiraMsg.get(num)?.t || ctx.user?.created_at || null;
    const ultimaMsg   = q.ultimaMsg.get(num)?.t   || null;
    const totalWarns  = num_(q.totalWarns.get(num)?.t);
    const totalGrupos = num_(q.totalGrupos.get(num)?.t);

    const agora     = Date.now();
    const sem7      = agora - 7  * 86_400_000;
    const sem14     = agora - 14 * 86_400_000;
    const msgsAtual = num_(q.msgsSemanAtual.get(num, sem7)?.t);
    const msgsAnt   = num_(q.msgsSemanAnt.get(num, sem14, sem7)?.t);

    const actGlobal = { msg:0, cmd:0, audio:0, fig:0, foto:0, video:0, doc:0, local:0, enquete:0 };
    for (const r of q.actGlobal.all(num)) if (r.type in actGlobal) actGlobal[r.type] = num_(r.t);
    const totalInteracoes = Object.values(actGlobal).reduce((a,b)=>a+b,0);

    const actGrupo = { ...actGlobal };
    for (const k of Object.keys(actGrupo)) actGrupo[k] = 0;
    if (ctx.eGrupo) for (const r of q.actGrupo.all(num, ctx.jid)) if (r.type in actGrupo) actGrupo[r.type] = num_(r.t);
    const totalGrupoAct = num_(q.totalGrupo.get(num, ctx.jid)?.t);

    let posicao = 0, totalMembros = 0, mediaGrupo = 0;
    if (ctx.eGrupo) {
      const rank = q.rankGrupo.all(ctx.jid);
      totalMembros = rank.length;
      const tot = rank.reduce((a,r)=>a+num_(r.t),0);
      mediaGrupo = totalMembros > 0 ? Math.round(tot/totalMembros) : 0;
      posicao = rank.findIndex(r => r.number === num) + 1;
    }
    const pctTop = totalMembros > 0 ? Math.round((posicao/totalMembros)*100) : 0;
    const acimaDaMedia = totalGrupoAct > mediaGrupo;

    const pctCmd     = totalInteracoes > 0 ? Math.round((actGlobal.cmd / totalInteracoes) * 100) : 0;
    const pctMsg     = totalInteracoes > 0 ? Math.round((actGlobal.msg / totalInteracoes) * 100) : 0;
    const midiaTotal = actGlobal.audio + actGlobal.fig + actGlobal.foto + actGlobal.video + actGlobal.doc;
    const pctMidia   = totalInteracoes > 0 ? Math.round((midiaTotal / totalInteracoes) * 100) : 0;

    const warnsGrupo = ctx.eGrupo ? countWarns(num, ctx.jid) : 0;
    const estaMutado = ctx.eGrupo ? !!q.isMuted.get(ctx.jid, num) : false;
    const msgStats   = getMsgStats(num);
    const media      = mediaPorDia(totalMsgs, primeiraMsg);

    const secoes = [
      {
        emoji: "👤", titulo: "PERFIL",
        itens: [
          `Nome: *${ctx.user.name}*`,
          `Cargo: *${cargo(ctx).replace(/^\S+\s*/, "")}*`,
          `VIP: ${prem ? "✅ Ativado" : "❌ Desativado"}`,
        ],
      },
      {
        emoji: "📊", titulo: "ATIVIDADE",
        itens: [
          `Mensagens: *${loc_(totalMsgs)}*`,
          `Comandos: *${loc_(actGlobal.cmd)}*`,
          `Mídias: *${loc_(midiaTotal)}*`,
          ctx.eGrupo && posicao > 0 ? `Ranking do grupo: *#${posicao}*` : null,
        ].filter(Boolean),
      },
      {
        emoji: "⚠️", titulo: "MODERAÇÃO",
        itens: [
          `Advertências: *${loc_(totalWarns)}*`,
          ctx.eGrupo ? `Neste grupo: *${loc_(warnsGrupo)}*` : null,
          ctx.eGrupo ? `Silenciado: ${estaMutado ? "✅ Sim" : "❌ Não"}` : null,
        ].filter(Boolean),
      },
      {
        emoji: "🕐", titulo: "TEMPO",
        itens: [
          `Ativo há: *${tempoAtivo(primeiraMsg)}*`,
          `Última mensagem: *${tempoDesde(ultimaMsg)}*`,
        ],
      },
    ];

    const corpo = painel({
      titulo: "MEU PERFIL",
      emoji:  "👤",
      header: [],
      secoes,
    });

    await ctx.reply(__rmd_wrap(corpo));
  },
};
