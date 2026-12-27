import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { listPalavroes } from "../../banco/db.js";
import { topo, base, L, H, SEP, FOOTER, card } from "../../ajudantes/visual.js";


// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/admin/listpalavrao.js
//   Visual System v5.0 (WA-safe)
// ════════════════════════════════════════════════════════




export default {
  nome: "listpalavrao", aliases: ["listpalavroes", "verpalavrao"], soGrupo: true,
  executar: async (ctx) => {
    const lista = listPalavroes(ctx.jid);
    if (!lista.length) {
      return ctx.reply(__rmd_wrap(card({
        titulo: "PALAVRÕES",
        emoji:  "🤬",
        linhas: [
          `_nenhuma palavra na lista_`,
          `➕ ${ctx.prefixo}antipalavrao (palavra)`,
        ],
      })));
    }

    const out = [
      topo("PALAVRÕES PROIBIDOS", "🤬"),
      L(`📊 Total: ${lista.length}`),
      base(),
      ``,
      H("📋", "LISTA"),
      ...lista.map((p, i) => `├› ◈ ${i + 1}. ${p}`),
      SEP,
      ``,
      FOOTER,
    ].join("\n");
    return ctx.reply(__rmd_wrap(out));
  },
};
