import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { removeRankBan, isRankBan } from "../../banco/db.js";
import { toJid } from "../../ferramentas/utils.js";

// rmbanrank @ → remove o ban do rank

export default {
  nome: "rmbanrank",
  soGrupo: true,
  executar: async (ctx) => {
    const alvo = ctx.getAlvo(ctx.args);
    if (!alvo) {
      return ctx.reply(__rmd_wrap(
        `╭── ✅ *RMBANRANK* ┣━━━━━━━━━━━━━━╮\n` +
        `├› Uso: ${ctx.prefixo}rmbanrank @pessoa\n` +
        `├› Remove o banimento do rank da pessoa.\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    if (!isRankBan(ctx.jid, alvo.numero)) {
      return ctx.conn.sendMessage(ctx.jid, {
        text: __rmd_wrap(`🩷 @${alvo.numero} não está banido do rank.`),
        mentions: [toJid(alvo.numero)],
      }, { quoted: ctx.msg });
    }

    removeRankBan(ctx.jid, alvo.numero);

    await ctx.conn.sendMessage(ctx.jid, {
      text:
        `╭── ✅ *RANK LIBERADO* ┣━━━━━━━━━━━━━━╮\n` +
        `├› 👤 @${alvo.numero}\n` +
        `├› ✅ Voltou a aparecer no rankativo.\n` +
        `╰┣━━━━━━━━━━━━━━╯`,
      mentions: [toJid(alvo.numero)],
    }, { quoted: ctx.msg });
  },
};
