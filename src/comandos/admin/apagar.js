import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { apagarMensagem } from "../../ferramentas/grupo.js";



export default {
  nome: "apagar", aliases: ["deletar", "del", "d"], soGrupo: true, precisaBotAdmin: true,
  executar: async (ctx) => {
    if (!ctx.temCitacao) return ctx.reply(__rmd_wrap("🩷 Cite a mensagem que deseja apagar."));
    const r = await apagarMensagem(ctx.conn, ctx.jid, ctx.quotedId, ctx.quotedParticipant);
    if (!r.ok) await ctx.reply(__rmd_wrap(`🩷 ${r.msg}`));
  },
};
