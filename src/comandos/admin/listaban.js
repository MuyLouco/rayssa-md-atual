import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { listListaNegra } from "../../banco/db.js";
import { topo, base, L, H, SEP, FOOTER, card } from "../../ajudantes/visual.js";




export default {
  nome: "listaban",
  aliases: ["listanegra2", "verlistanegra", "listabanidos"],
  soGrupo: true,
  executar: async (ctx) => {
    const lista = listListaNegra(ctx.jid);
    if (!lista.length) {
      return ctx.reply(__rmd_wrap(card({
        titulo: "LISTA NEGRA",
        emoji:  "⚫",
        linhas: [
          `_nenhum número na lista negra_`,
          `➕ ${ctx.prefixo}listanegra (número/@)`,
        ],
      })));
    }

    const out = [
      topo("LISTA NEGRA", "⚫"),
      L(`📊 Total: ${lista.length}`),
      base(),
      ``,
      H("📋", "NÚMEROS"),
      ...lista.map((n, i) => `├› ◈ ${i + 1}. ${n}`),
      SEP,
      `├› 🗑️ Remover: ${ctx.prefixo}rmlistaban (número)`,
      SEP,
      ``,
      FOOTER,
    ].join("\n");
    return ctx.reply(__rmd_wrap(out));
  },
};
