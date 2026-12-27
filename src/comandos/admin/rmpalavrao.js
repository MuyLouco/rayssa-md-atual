import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { removePalavrao, hasPalavrao } from "../../banco/db.js";




export default {
  nome: "rmpalavrao", aliases: ["rvpalavrao", "delpalavrao", "removerpalavrao"], soGrupo: true,
  executar: async (ctx) => {
    const palavra = ctx.args.join(" ").trim().toLowerCase();
    if (!palavra)
      return ctx.reply(__rmd_wrap(`🩷 Use: ${ctx.prefixo}rmpalavrao <palavra>`));
    if (!hasPalavrao(ctx.jid, palavra))
      return ctx.reply(__rmd_wrap(`🩷 A palavra *${palavra}* não está na lista.`));
    removePalavrao(ctx.jid, palavra);
    return ctx.reply(__rmd_wrap(`🩷 Palavra *${palavra}* removida. ✅`));
  },
};
