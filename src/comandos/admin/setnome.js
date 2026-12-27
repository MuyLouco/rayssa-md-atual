import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { setNomeGrupo } from "../../ferramentas/grupo.js";



export default {
  nome: "setnome", aliases: ["renomear", "setname"], soGrupo: true, precisaBotAdmin: true,
  executar: async (ctx) => {
    const nome = ctx.args.join(" ");
    if (!nome) return ctx.reply(__rmd_wrap(`🩷 Use: ${ctx.prefixo}setnome <novo nome>`));
    const r = await setNomeGrupo(ctx.conn, ctx.jid, nome);
    await ctx.reply(__rmd_wrap(`🩷 ${r.msg}`));
  },
};
