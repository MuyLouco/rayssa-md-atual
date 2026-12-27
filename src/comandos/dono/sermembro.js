import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { rebaixarMembro } from "../../ferramentas/grupo.js";


// Dono se rebaixa a membro comum (em si mesmo).


export default {
  nome: "sermembro",
  aliases: ["virarmembro", "desadminme"],
  soGrupo: true,
  precisaBotAdmin: true,
  executar: async (ctx) => {
    if (!ctx.eBotAdmin)
      return ctx.reply(__rmd_wrap("🩷 ❌ Preciso ser admin do grupo para te rebaixar."));
    if (!ctx.eAdminGrupo)
      return ctx.reply(__rmd_wrap("🩷 Você já é membro comum."));

    const r = await rebaixarMembro(ctx.conn, ctx.jid, ctx.autorNumber, ctx.groupMeta, { permitirSelf: true });
    await ctx.reply(__rmd_wrap(`🩷 ${r.msg}`));
  },
};
