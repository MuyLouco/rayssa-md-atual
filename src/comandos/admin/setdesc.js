import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { setDescGrupo } from "../../ferramentas/grupo.js";



export default {
  nome: "setdesc", aliases: ["descricao", "setdescription"], soGrupo: true, precisaBotAdmin: true,
  executar: async (ctx) => {
    const desc = ctx.args.join(" ");
    if (!desc) return ctx.reply(__rmd_wrap(`🩷 Use: ${ctx.prefixo}setdesc <nova descrição>`));
    const r = await setDescGrupo(ctx.conn, ctx.jid, desc);
    await ctx.reply(__rmd_wrap(`🩷 ${r.msg}`));
  },
};
