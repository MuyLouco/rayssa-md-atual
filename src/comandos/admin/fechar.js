import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { fecharGrupo } from "../../ferramentas/grupo.js";



export default {
  nome: "fechar", aliases: ["fechargrupo", "close", "gf", "grupo f"], soGrupo: true, precisaBotAdmin: true,
  executar: async (ctx) => {
    const r = await fecharGrupo(ctx.conn, ctx.jid);
    await ctx.reply(__rmd_wrap(`🩷 ${r.msg}`));
  },
};
