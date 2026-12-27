import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { getWarns, getConfig } from "../../banco/db.js";
import { formatDate } from "../../ferramentas/utils.js";
import { topo, base, L, H, SEP, FOOTER } from "../../ajudantes/visual.js";


// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/admin/veradv.js
//   Visual System v5.0 (WA-safe)
// ════════════════════════════════════════════════════════





export default {
  nome: "veradv",
  aliases: ["advsdo", "minhasadv", "advertencias"],
  soGrupo: true,

  executar: async (ctx) => {
    const alvo = ctx.getAlvo(ctx.args);
    if (!alvo) return ctx.reply(__rmd_wrap("🩷 Cite ou mencione o membro para ver as advertências."));

    const lista = getWarns(alvo.numero, ctx.jid);
    const max   = getConfig("warn_max", "3");

    if (!lista.length) {
      return ctx.conn.sendMessage(ctx.jid, {
        text: `🩷 @${alvo.numero} _(${alvo.nome})_ não possui advertências. ✅`,
        mentions: alvo.mention,
      }, { quoted: ctx.msg });
    }

    const itens = lista.map((w, i) =>
      `├› ◈ ${i + 1}. ${w.motivo || "Sem motivo"} _(${formatDate(w.warned_at)})_`
    );

    const txt = [
      topo("ADVERTÊNCIAS", "⚠️"),
      L(`👤 @${alvo.numero} _(${alvo.nome})_`),
      L(`📊 Total: *${lista.length}/${max}*`),
      base(),
      ``,
      H("📋", "HISTÓRICO"),
      ...itens,
      SEP,
      ``,
      FOOTER,
    ].join("\n");

    await ctx.conn.sendMessage(ctx.jid, { text: txt, mentions: alvo.mention }, { quoted: ctx.msg });
  },
};
