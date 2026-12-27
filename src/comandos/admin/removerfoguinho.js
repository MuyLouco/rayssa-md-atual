import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { removerHorario } from "../../sistemas/foguinho.js";


// !removerfoguinho HH:MM — remove horário do foguinho do grupo


export default {
  nome: "removerfoguinho",
  aliases: ["rmfoguinho", "delfoguinho"],
  executar: async (ctx) => {
    if (!ctx.eGrupo) return ctx.reply(__rmd_wrap("🩷 use em um grupo."));
    if (!ctx.eDono && !ctx.eAdminBot && !ctx.eAdminGrupo)
      return ctx.reply(__rmd_wrap("🩷 apenas *administradores* podem configurar o foguinho."));
    const arg = ctx.args[0];
    if (!arg) return ctx.reply(__rmd_wrap(`🩷 use: *${ctx.prefixo}removerfoguinho HH:MM*`));

    const r = removerHorario(ctx.jid, arg);
    if (!r.ok) {
      if (r.erro === "formato")     return ctx.reply(__rmd_wrap("⛔ formato inválido. Use *HH:MM* (ex: 14:30)."));
      if (r.erro === "inexistente") return ctx.reply(__rmd_wrap(`⚠️ o horário *${r.hora}* não estava cadastrado.`));
      return ctx.reply(__rmd_wrap("⛔ não consegui remover."));
    }
    return ctx.reply(__rmd_wrap(`🗑️ horário *${r.hora}* removido.`));
  },
};
