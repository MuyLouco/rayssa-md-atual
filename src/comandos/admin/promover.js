import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { promoverMembro } from "../../ferramentas/grupo.js";


// ════════════════════════════════════════════════════════ \\
//         RAYSSA MD — admin/promover.js                  \\
//   Promove um membro a administrador do grupo             \\
// ════════════════════════════════════════════════════════ \\



export default {
  nome: "promover",
  aliases: ["promote", "promoveradmin"],
  soGrupo: true,
  precisaBotAdmin: true,

  executar: async (ctx) => {
    if (!ctx.eBotAdmin)
      return ctx.reply(__rmd_wrap("🩷 ❌ Preciso ser admin do grupo para promover membros."));

    const alvo = ctx.getAlvo(ctx.args);
    if (!alvo)
      return ctx.reply(__rmd_wrap("🩷 Cite ou mencione o membro que deseja promover."));

    const r = await promoverMembro(ctx.conn, ctx.jid, alvo.numero, ctx.groupMeta);

    await ctx.replyMention(`🩷 ${r.msg}`, r.mentions || []);
  },
};
