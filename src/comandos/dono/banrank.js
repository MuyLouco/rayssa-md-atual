import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { addRankBan, isRankBan } from "../../banco/db.js";
import { toJid } from "../../ferramentas/utils.js";

// banrank @ → bane do rankativo (msgs continuam contando, só não aparece mais)

export default {
  nome: "banrank",
  soGrupo: true,
  executar: async (ctx) => {
    const alvo = ctx.getAlvo(ctx.args);
    if (!alvo) {
      return ctx.reply(__rmd_wrap(
        `╭── 🚫 *BANRANK* ┣━━━━━━━━━━━━━━╮\n` +
        `├› Uso: ${ctx.prefixo}banrank @pessoa\n` +
        `├› A pessoa fica banida do rankativo,\n` +
        `├› mas suas msgs continuam contando.\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    if (isRankBan(ctx.jid, alvo.numero)) {
      return ctx.conn.sendMessage(ctx.jid, {
        text: __rmd_wrap(`🩷 @${alvo.numero} já está banido do rank.`),
        mentions: [toJid(alvo.numero)],
      }, { quoted: ctx.msg });
    }

    addRankBan(ctx.jid, alvo.numero);

    await ctx.conn.sendMessage(ctx.jid, {
      text:
        `╭── 🚫 *BANIDO DO RANK* ┣━━━━━━━━━━━━━━╮\n` +
        `├› 👤 @${alvo.numero}\n` +
        `├› ❌ Não aparece mais no rankativo.\n` +
        `├› ✅ Msgs continuam sendo contadas.\n` +
        `╰┣━━━━━━━━━━━━━━╯`,
      mentions: [toJid(alvo.numero)],
    }, { quoted: ctx.msg });
  },
};
