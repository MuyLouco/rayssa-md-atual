import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { adicionarHorario, ehAtivo, MAX_HORARIOS } from "../../sistemas/foguinho.js";


// !foguinhohora HH:MM — adiciona horário ao foguinho do grupo


export default {
  nome: "foguinhohora",
  aliases: ["addfoguinho", "fogohora"],
  executar: async (ctx) => {
    if (!ctx.eGrupo) return ctx.reply(__rmd_wrap("🩷 use em um grupo."));
    if (!ctx.eDono && !ctx.eAdminBot && !ctx.eAdminGrupo)
      return ctx.reply(__rmd_wrap("🩷 apenas *administradores* podem configurar o foguinho."));
    const arg = ctx.args[0];
    if (!arg) return ctx.reply(__rmd_wrap(`🩷 use: *${ctx.prefixo}foguinhohora HH:MM*`));

    const r = adicionarHorario(ctx.jid, arg);
    if (!r.ok) {
      if (r.erro === "formato")    return ctx.reply(__rmd_wrap("⛔ formato inválido. Use *HH:MM* (ex: 14:30)."));
      if (r.erro === "limite")     return ctx.reply(__rmd_wrap(`⛔ limite atingido (${r.limite} horários por grupo).`));
      if (r.erro === "duplicado")  return ctx.reply(__rmd_wrap(`⚠️ o horário *${r.hora}* já está cadastrado.`));
      return ctx.reply(__rmd_wrap("⛔ não consegui adicionar."));
    }
    const aviso = ehAtivo(ctx.jid) ? "" : `\n💡 ative com *${ctx.prefixo}foguinho on*.`;
    return ctx.reply(__rmd_wrap(`🔥 horário *${r.hora}* adicionado.${aviso}`));
  },
};
