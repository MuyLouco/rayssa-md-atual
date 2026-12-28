import { db } from "../../../banco/relacionamentos.js";
import { toJid, extractNumber } from "../../../ferramentas/utils.js";
import { card } from "../../../ajudantes/visual.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — geral/casamento/relstatus.js
//   Visual System v5.0 (WA-safe)
// ════════════════════════════════════════════════════════





const R = { buscarUser: db.prepare(`SELECT * FROM relacionamentos WHERE user1 = ? OR user2 = ?`) };

function getParceiro(rel, n) { return rel.user1 === n ? rel.user2 : rel.user1; }

function tempoDinamico(desde) {
  const diff = Math.max(0, Date.now() - desde);
  const seg = Math.floor(diff / 1000);
  if (seg < 60)   return `${seg} segundo${seg === 1 ? "" : "s"}`;
  const min = Math.floor(seg / 60);
  if (min < 60)   return `${min} minuto${min === 1 ? "" : "s"}`;
  const h = Math.floor(min / 60);
  if (h < 24)     return `${h} hora${h === 1 ? "" : "s"}`;
  const d = Math.floor(h / 24);
  return `${d} dia${d === 1 ? "" : "s"}`;
}

export default {
  nome: "dupla",
  aliases: ["minhadupla", "meurel", "relacionamento", "meustatus"],
  soGrupo: true,
  executar: async (ctx) => {
    let alvo = ctx.autorNumber;
    if ((ctx.mentionedJids || [])[0]) alvo = extractNumber(ctx.mentionedJids[0]);
    else if (ctx.args?.[0]) {
      const n = extractNumber(ctx.args[0]);
      if (n && n.length >= 8) alvo = n;
    }

    const rel = R.buscarUser.get(alvo, alvo);
    if (!rel) {
      const txt = alvo === ctx.autorNumber
        ? `🩷 @${alvo}, tu tá solteirão(a) 😂`
        : `🩷 @${alvo} não tá com ninguém ainda 👀`;
      return ctx.conn.sendMessage(ctx.jid, { text: txt, mentions: [toJid(alvo)] }, { quoted: ctx.msg });
    }

    const parc = getParceiro(rel, alvo);
    const ico = rel.status === "casado" ? "💍" : "💚";
    const linhas = [
      `@${alvo} + @${parc}`,
      ``,
      `💚 Namorando há: *${tempoDinamico(rel.desde)}*`,
    ];
    if (rel.status === "casado" && rel.casado_em) {
      linhas.push(`💍 Casados há: *${tempoDinamico(rel.casado_em)}*`);
    }

    await ctx.conn.sendMessage(ctx.jid, {
      text: card({ titulo: "RELACIONAMENTO", emoji: ico, linhas }),
      mentions: [toJid(alvo), toJid(parc)],
    }, { quoted: ctx.msg });
  },
};
