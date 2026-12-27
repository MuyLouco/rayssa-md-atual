import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { unbanUser, isBanned } from "../../banco/db.js";



export default {
  nome: "unbanglobal", aliases: ["desbanbot", "desbanear"], soGrupo: false,
  executar: async (ctx) => {
    const alvo = ctx.getAlvo(ctx.args);
    if (!alvo) return ctx.reply(__rmd_wrap("🩷 Cite, mencione ou informe o número."));
    if (!isBanned(alvo.numero)) return ctx.reply(__rmd_wrap(`🩷 @${alvo.numero} não está banido.`));
    unbanUser(alvo.numero);
    await ctx.conn.sendMessage(ctx.jid, {
      text:
        `╭── ✅ *DESBAN GLOBAL* ───────╮\n` +
        `├› 👤 @${alvo.numero} _(${alvo.nome})_\n` +
        `├› ✅ Desbanido do bot!\n` +
        `╰┣━━━━━━━━━━━━━━╯`,
      mentions: alvo.mention,
    }, { quoted: ctx.msg });
  },
};
