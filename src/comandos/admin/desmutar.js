import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { unmuteUser, isMutedUser } from "../../banco/db.js";
import { toJid } from "../../ferramentas/utils.js";


// Desmuta uma pessoa.



export default {
  nome: "desmutar",
  aliases: ["dessilenciar", "unmute", "desmute"],
  soGrupo: true,
  executar: async (ctx) => {
    const alvo = ctx.getAlvo(ctx.args);
    if (!alvo)
      return ctx.reply(__rmd_wrap(
        `╭── 🔊 *DESMUTAR* ┣━━━━━━━━━━━━━━╮\n` +
        `├› Marque com @ ou responda\n` +
        `├› uma mensagem da pessoa.\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));

    if (!isMutedUser(ctx.jid, alvo.numero))
      return ctx.reply(__rmd_wrap(`🩷 @${alvo.numero} não está mutado.`));

    unmuteUser(ctx.jid, alvo.numero);

    await ctx.conn.sendMessage(ctx.jid, {
      text:
        `╭── 🔊 *DESMUTADO* ┣━━━━━━━━━━━━━━╮\n` +
        `├› 👤 @${alvo.numero}\n` +
        `├› ✅ Pode mandar msgs novamente.\n` +
        `╰┣━━━━━━━━━━━━━━╯`,
      mentions: [toJid(alvo.numero)],
    }, { quoted: ctx.msg });
  },
};
