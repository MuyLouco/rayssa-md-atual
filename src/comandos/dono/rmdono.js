import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { removeDono } from "../../ferramentas/permissoes.js";



export default {
  nome: "rmdono", aliases: ["removerdono"], soGrupo: false,
  executar: async (ctx) => {
    const alvo = ctx.getAlvo(ctx.args);
    if (!alvo) return ctx.reply(__rmd_wrap("🩷 Cite, mencione ou informe o número."));
    const r = removeDono(alvo.numero);
    if (r === "principal") return ctx.reply(__rmd_wrap("🩷 ⭐ O *dono principal* não pode ser removido."));
    if (r === null)        return ctx.reply(__rmd_wrap("🩷 Não é possível remover o único dono!"));
    if (!r)                return ctx.reply(__rmd_wrap(`🩷 ${alvo.numero} não é dono.`));
    await ctx.reply(__rmd_wrap(`🩷 ${alvo.numero} removido dos donos. ✅`));
  },
};
