import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { banUser, isBanned } from "../../banco/db.js";
import { isDono } from "../../ferramentas/permissoes.js";



export default {
  nome: "banglobal", aliases: ["banbot", "banirusuario"], soGrupo: false,
  executar: async (ctx) => {
    const alvo = ctx.getAlvo(ctx.args);
    if (!alvo) return ctx.reply(__rmd_wrap("🩷 Cite, mencione ou informe o número."));
    if (isDono(alvo.numero)) return ctx.reply(__rmd_wrap("🛡️ Não posso banir um *dono* do bot."));
    if (isBanned(alvo.numero)) return ctx.reply(__rmd_wrap(`🩷 @${alvo.numero} já está banido.`));
    const motivo = ctx.args.join(" ") || "Sem motivo";
    banUser(alvo.numero, motivo);
    await ctx.conn.sendMessage(ctx.jid, {
      text:
        `╭── 🚫 *BAN GLOBAL* ┣━━━━━━━━━━━━━━╮\n` +
        `├› 👤 @${alvo.numero} _(${alvo.nome})_\n` +
        `├› 📝 Motivo: ${motivo}\n` +
        `├› ❌ Banido do bot!\n` +
        `╰┣━━━━━━━━━━━━━━╯`,
      mentions: alvo.mention,
    }, { quoted: ctx.msg });
  },
};
