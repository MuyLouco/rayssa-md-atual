import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { addDono } from "../../ferramentas/permissoes.js";



export default {
  nome: "setdono", aliases: ["meudono"], soGrupo: false,
  executar: async (ctx) => {
    const ok = addDono(ctx.autorNumber);
    if (!ok) return ctx.reply(__rmd_wrap("🩷 Você já é dono do bot!"));
    await ctx.reply(__rmd_wrap(`🩷 👑 *${ctx.autorNumber}* definido como *dono do bot*! ✅`));
  },
};
