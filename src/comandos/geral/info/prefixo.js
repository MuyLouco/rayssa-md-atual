import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { card } from "../../../ajudantes/visual.js";
import { isMultiprefixoAtivo, getPrefixosGrupo } from "../../../ferramentas/prefixos.js";


// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/info/prefixo.js
//   Visual System v5.0 (WA-safe)
// ════════════════════════════════════════════════════════



export default {
  nome: "prefixo",
  aliases: ["prefix"],
  soGrupo: false,
  semPrefixo: true,
  oculto: true,
  executar: async (ctx) => {
    // Se o grupo tiver multiprefixo ativo, mostra os prefixos cadastrados
    // NESSE grupo. Caso contrário (PV ou multiprefixo off), mostra o prefixo
    // padrão/fixo do bot (ctx.prefixo).
    let lista = [ctx.prefixo];
    let multi = false;
    if (ctx.eGrupo && ctx.from && isMultiprefixoAtivo(ctx.from)) {
      const cadastrados = getPrefixosGrupo(ctx.from);
      if (cadastrados.length > 0) {
        lista = cadastrados;
        multi = true;
      }
    }

    const linhas = multi
      ? [
          `🔑 prefixos deste grupo:`,
          ...lista.map((p) => `   \`${p}\``),
          `📋 use: \`${lista[0]}menu\``,
        ]
      : [
          `🔑 atual: \`${ctx.prefixo}\``,
          `📋 use: \`${ctx.prefixo}menu\``,
        ];

    await ctx.reply(__rmd_wrap(card({
      titulo: "PREFIXO",
      emoji:  "🔣",
      linhas,
    })));
  },
};
