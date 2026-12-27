import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { linkGrupo } from "../../ferramentas/grupo.js";



export default {
  nome: "link", aliases: ["convite", "convitelink"], soGrupo: true, precisaBotAdmin: true,
  executar: async (ctx) => {
    const r = await linkGrupo(ctx.conn, ctx.jid);
    await ctx.reply(__rmd_wrap(`🩷 ${r.msg}`));
  },
};
