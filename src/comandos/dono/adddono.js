import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { addDono } from "../../ferramentas/permissoes.js";



export default {
  nome: "adddono", aliases: ["novodono"], soGrupo: false,
  executar: async (ctx) => {
    const alvo = ctx.getAlvo(ctx.args);
    if (!alvo) return ctx.reply(__rmd_wrap("🩷 Cite, mencione ou informe o número."));
    const ok = addDono(alvo.numero);
    if (!ok) return ctx.reply(__rmd_wrap(`🩷 ${alvo.numero} já é dono.`));
    await ctx.conn.sendMessage(ctx.jid, {
      text:
        `╭── 👑 *NOVO DONO* ┣━━━━━━━━━━━━━━╮\n` +
        `├› 👤 @${alvo.numero} _(${alvo.nome})_\n` +
        `├› 👑 Agora é dono do bot!\n` +
        `╰┣━━━━━━━━━━━━━━╯`,
      mentions: alvo.mention,
    }, { quoted: ctx.msg });
  },
};
