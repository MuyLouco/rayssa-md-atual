import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { getNota, removeNota } from "../../../banco/db.js";



export default {
  nome: "deletarnota", aliases: ["removernota", "apagarnota"], soGrupo: true,
  executar: async (ctx) => {
    if (!ctx.eAdminBot && !ctx.eAdminGrupo)
      return ctx.reply(__rmd_wrap("🩷 Apenas admins podem deletar notas."));
    const titulo = ctx.args.join(" ");
    if (!titulo) return ctx.reply(__rmd_wrap(`🩷 Use: ${ctx.prefixo}deletarnota <titulo>`));
    if (!getNota(ctx.jid, titulo)) return ctx.reply(__rmd_wrap(`🩷 Nota *${titulo}* não encontrada.`));
    removeNota(ctx.jid, titulo);
    await ctx.reply(__rmd_wrap(`🩷 Nota *${titulo}* deletada. ✅`));
  },
};
