import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { topo, base, L, H, SEP, FOOTER } from "../../../ajudantes/visual.js";


// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/info/novidades.js
//   Visual System v5.0 (WA-safe)
// ════════════════════════════════════════════════════════

import { NOVIDADE } from "../../../inteligencia/novidades.js";


function bloco(emoji, titulo, itens) {
  if (!itens || !itens.length) return [];
  return [H(emoji, titulo), ...itens.map(x => `├› ◈ ${x}`), SEP, ``];
}

export default {
  nome: "novidades",
  aliases: ["novidade", "changelog", "atualizacao", "atualizacoes"],
  executar: async (ctx) => {
    const n = NOVIDADE;
    const out = [
      topo("NOVIDADES", "🆕"),
      L(`📦 versão atual: *${n.versao}*`),
      base(),
      ``,
      ...bloco("✨", "ADICIONADO",  n.adicionado),
      ...bloco("🗑️", "REMOVIDO",   n.removido),
      ...bloco("🛠️", "CORRIGIDO",  n.corrigido),
      ...bloco("⚙️", "MELHORADO",  n.melhorado),
      FOOTER,
    ];
    await ctx.reply(__rmd_wrap(out.join("\n")));
  },
};
