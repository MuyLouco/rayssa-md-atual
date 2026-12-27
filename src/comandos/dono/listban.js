import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { listBanned } from "../../banco/db.js";
import { formatDate } from "../../ferramentas/utils.js";
import { topo, base, L, H, SEP, FOOTER } from "../../ajudantes/visual.js";


// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/dono/listban.js
//   Visual System v5.0 (WA-safe)
// ════════════════════════════════════════════════════════





export default {
  nome: "listban", aliases: ["banidos", "listabanidos"], soGrupo: false,
  executar: async (ctx) => {
    const lista = listBanned();
    if (!lista.length) return ctx.reply(__rmd_wrap("🩷 Nenhum usuário banido do bot. ✅"));

    const itens = [];
    lista.forEach((b, i) => {
      itens.push(`├› ◈ ${i+1}. 🚫 ${b.number}`);
      itens.push(`├› 📝 ${b.motivo || "Sem motivo"} _(${formatDate(b.banned_at)})_`);
    });

    const txt = [
      topo("BANIDOS DO BOT", "🚫"),
      L(`📊 Total: ${lista.length}`),
      base(),
      ``,
      H("📋", "LISTA"),
      ...itens,
      SEP,
      ``,
      FOOTER,
    ].join("\n");
    await ctx.reply(__rmd_wrap(txt));
  },
};
