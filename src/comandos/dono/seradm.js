import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { promoverMembro } from "../../ferramentas/grupo.js";


// Dono se promove a admin do grupo (em si mesmo).


export default {
  nome: "seradm",
  aliases: ["serad", "viradm"],
  soGrupo: true,
  precisaBotAdmin: true,
  executar: async (ctx) => {
    if (!ctx.eBotAdmin)
      return ctx.reply(__rmd_wrap("🩷 ❌ Preciso ser admin do grupo para te promover."));
    if (ctx.eAdminGrupo)
      return ctx.reply(__rmd_wrap("🩷 Você já é admin do grupo."));

    const r = await promoverMembro(ctx.conn, ctx.jid, ctx.autorNumber, ctx.groupMeta);
    await ctx.reply(__rmd_wrap(`🩷 ${r.msg}`));
  },
};
