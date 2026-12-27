import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { getNotas } from "../../../banco/db.js";
import { topo, base, L, H, SEP, FOOTER, card } from "../../../ajudantes/visual.js";


// ════════════════════════════════════════════════════════
//   RAYSSA MD — geral/notas/notas.js
//   Visual System v5.0 (WA-safe)
// ════════════════════════════════════════════════════════




export default {
  nome: "notas",
  aliases: ["listanotas", "minhasnotas"],
  executar: async (ctx) => {
    const escopo = ctx.eGrupo ? ctx.jid : ctx.autorNumber;
    const lista = getNotas(escopo) || [];
    if (!lista.length) {
      return ctx.reply(__rmd_wrap(card({
        titulo: "NOTAS",
        emoji:  "📝",
        linhas: [
          `_nenhuma nota salva_`,
          `➕ ${ctx.prefixo}salvarnota (titulo | texto)`,
        ],
      })));
    }
    const itens = lista.map((n, i) => `├› ◈ ${i + 1}. *${n.titulo || n.title || n.nome}*`);
    await ctx.reply(__rmd_wrap([
      topo("NOTAS", "📝"),
      L(`📊 Total: ${lista.length}`),
      base(),
      ``,
      H("📋", "LISTA"),
      ...itens,
      SEP,
      ``,
      `├› 👁️ ver: ${ctx.prefixo}nota (titulo)`,
      `├› ❌ apagar: ${ctx.prefixo}deletarnota (titulo)`,
      ``,
      FOOTER,
    ].join("\n")));
  },
};
