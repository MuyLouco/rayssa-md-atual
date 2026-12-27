import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { rebaixarMembro } from "../../ferramentas/grupo.js";


// ════════════════════════════════════════════════════════ \\
//         RAYSSA MD — admin/rebaixar.js                  \\
//   Remove o cargo de administrador de um membro           \\
// ════════════════════════════════════════════════════════ \\



export default {
  nome: "rebaixar",
  aliases: ["demote", "desadmin"],
  soGrupo: true,
  precisaBotAdmin: true,

  executar: async (ctx) => {
    if (!ctx.eBotAdmin)
      return ctx.reply(__rmd_wrap("🩷 ❌ Preciso ser admin do grupo para rebaixar membros."));

    const alvo = ctx.getAlvo(ctx.args);
    if (!alvo)
      return ctx.reply(__rmd_wrap("🩷 Cite ou mencione o admin que deseja rebaixar."));

    const r = await rebaixarMembro(ctx.conn, ctx.jid, alvo.numero, ctx.groupMeta);

    await ctx.replyMention(`🩷 ${r.msg}`, r.mentions || []);
  },
};
