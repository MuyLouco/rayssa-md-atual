import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { getDonoPrincipal } from "../../../banco/db.js";
import { card } from "../../../ajudantes/visual.js";


// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/info/dono.js
//   Visual System v5.0 (WA-safe)
// ════════════════════════════════════════════════════════




export default {
  nome: "dono", aliases: ["meudono", "criador"],
  executar: async (ctx) => {
    const num = getDonoPrincipal();
    if (!num) return ctx.reply(__rmd_wrap("🩷 Nenhum dono principal configurado."));

    await ctx.conn.sendMessage(ctx.jid, {
      text: card({
        titulo: "DONO PRINCIPAL",
        emoji:  "👑",
        linhas: [
          `⭐ wa.me/${num}`,
          ``,
          `⚡ Responsável pelo sistema,`,
          `   suporte e desenvolvimento.`,
        ],
      }),
    }, { quoted: ctx.msg });
  },
};
