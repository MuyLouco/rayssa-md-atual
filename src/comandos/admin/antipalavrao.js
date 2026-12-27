import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { addPalavrao, hasPalavrao } from "../../banco/db.js";




export default {
  nome: "antipalavrao", aliases: ["addpalavrao", "addpalavra"], soGrupo: true,
  executar: async (ctx) => {
    const palavra = ctx.args.join(" ").trim().toLowerCase();
    if (!palavra) {
      return ctx.reply(__rmd_wrap(
        `╭── 🤬 *ANTI-PALAVRÃO* ───────╮\n` +
        `├› Use: ${ctx.prefixo}antipalavrao <palavra>\n` +
        `├› Lista: ${ctx.prefixo}listpalavrao\n` +
        `├› Remover: ${ctx.prefixo}rmpalavrao <palavra>\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }
    if (hasPalavrao(ctx.jid, palavra))
      return ctx.reply(__rmd_wrap(`🩷 A palavra *${palavra}* já está bloqueada.`));
    addPalavrao(ctx.jid, palavra);
    return ctx.reply(__rmd_wrap(`🩷 Palavra *${palavra}* adicionada à lista de bloqueios. ✅`));
  },
};
