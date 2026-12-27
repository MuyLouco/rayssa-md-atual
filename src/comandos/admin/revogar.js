import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { revogarLink } from "../../ferramentas/grupo.js";



export default {
  nome: "revogar", aliases: ["novolink", "revokelink"], soGrupo: true, precisaBotAdmin: true,
  executar: async (ctx) => {
    const r = await revogarLink(ctx.conn, ctx.jid);
    await ctx.reply(__rmd_wrap(`🩷 ${r.msg}`));
  },
};
