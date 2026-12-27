import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";


// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/admin/todos.js                  \\
//   Marca todos via mentionAll nativo do WhatsApp.        \\
//   Uso: só admin de grupo ou dono do bot.                \\
// ════════════════════════════════════════════════════════ \\

export default {
  nome: "todos",
  aliases: ["all", "mentionall"],
  soGrupo: true,
  categoria: "admin",
  executar: async (ctx) => {
    // Só admin de grupo ou dono/admin do bot
    if (!ctx.eDono && !ctx.eAdminBot && !ctx.eAdminGrupo) {
      return ctx.reply(__rmd_wrap("🛡️ Este comando é exclusivo para administradores."));
    }

    const texto = ctx.args.join(" ").trim() || "👋🏻 Ei pessoal!";

    await ctx.conn.sendMessage(ctx.jid, {
      text: texto,
      mentionAll: true,
    }, { quoted: ctx.msg });
  },
};
