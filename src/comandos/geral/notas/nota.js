import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { getNota } from "../../../banco/db.js";
import { formatDate } from "../../../ferramentas/utils.js";
import { topo, base, L, H, SEP, FOOTER } from "../../../ajudantes/visual.js";


// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/notas/nota.js
//   Visual System v5.0 (WA-safe)
// ════════════════════════════════════════════════════════





export default {
  nome: "nota",
  aliases: ["vernota", "ver#"],
  soGrupo: true,
  executar: async (ctx) => {
    const titulo = ctx.args.join(" ").trim();
    if (!titulo) return ctx.reply(__rmd_wrap(`🩷 Use: *${ctx.prefixo}nota (titulo)*`));

    const nota = getNota(ctx.jid, titulo);
    if (!nota) return ctx.reply(__rmd_wrap(`🩷 Nota *${titulo}* não encontrada.`));

    const txt = [
      topo(nota.titulo.toUpperCase(), "📝"),
      L(`👤 por ${nota.criado_por}`),
      L(`📅 ${formatDate(nota.criado_at)}`),
      base(),
      ``,
      H("📄", "CONTEÚDO"),
      ...String(nota.conteudo).split("\n").map(l => `├› ${l}`),
      SEP,
      ``,
      FOOTER,
    ].join("\n");

    await ctx.reply(__rmd_wrap(txt));
  },
};
