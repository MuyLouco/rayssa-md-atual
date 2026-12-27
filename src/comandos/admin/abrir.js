import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { abrirGrupo } from "../../ferramentas/grupo.js";



export default {
  nome: "abrir", aliases: ["abrirgrupo", "open", "ga", "grupo a"], soGrupo: true, precisaBotAdmin: true,
  executar: async (ctx) => {
    const r = await abrirGrupo(ctx.conn, ctx.jid);
    await ctx.reply(__rmd_wrap(`🩷 ${r.msg}`));
  },
};
