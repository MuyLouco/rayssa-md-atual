import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { INFOS, APELIDOS } from "./info_data.js";
import { card } from "../../../ajudantes/visual.js";
import { resolveComando } from "../../../inteligencia/syncEngine.js";


// ════════════════════════════════════════════════════════
//   RAYSSA MD — geral/info/info.js (v5.0)
//   Reaproveita a base INFOS/APELIDOS do original.
// ════════════════════════════════════════════════════════

// IMPORTANTE: este arquivo SUBSTITUI apenas o bloco final de UI.
// A base INFOS/APELIDOS é importada do original que fica preservado
// como `info_data.js`. Se você ainda não criou esse arquivo, copie
// o conteúdo das duas constantes (INFOS e APELIDOS) do info.js
// original para `src/comandos/geral/info/info_data.js` exportando:
//   export { INFOS, APELIDOS };
// Assim mantemos toda a documentação intacta com o novo visual.




export default {
  nome: "info",
  aliases: ["sobre", "?"],
  executar: async (ctx) => {
    const p   = ctx.prefixo;
    const arg = (ctx.args[0] || "").toLowerCase().replace(/^[!./#$%]/, "");

    if (!arg) {
      return ctx.reply(__rmd_wrap(card({
        titulo: "INFO",
        emoji:  "ℹ️",
        linhas: [
          `❌ informe o nome do comando`,
          ``,
          `💡 uso: *${p}info (comando)*`,
          ``,
          `📌 exemplos:`,
          `➤ ${p}info multiprefixo`,
          `➤ ${p}info sticker`,
          `➤ ${p}info ban`,
        ],
      })));
    }

    const chave = APELIDOS[arg] || arg;
    let i = INFOS[chave];

    if (!i) {
      try {
        
        const real = resolveComando(chave);
        if (real) {
          i = {
            titulo: `🧩 ${real.nome.toUpperCase()}`,
            desc:   `Comando real do bot (categoria: ${real.categoria}).` +
                    (real.aliases?.length ? ` Aliases: ${real.aliases.join(", ")}.` : ""),
            uso:    `{p}${real.nome}`,
          };
        }
      } catch {}
    }

    if (!i) {
      return ctx.reply(__rmd_wrap(card({
        titulo: "INFO",
        emoji:  "ℹ️",
        linhas: [
          `❌ não encontrei info para *${arg}*`,
          ``,
          `💡 confira o nome em *${p}menu*`,
        ],
      })));
    }

    await ctx.reply(__rmd_wrap(card({
      titulo: "INFO",
      emoji:  "ℹ️",
      linhas: [
        i.titulo,
        ``,
        `📖 *o que faz:*`,
        `➤ ${i.desc}`,
        ``,
        `🛠️ *como usar:*`,
        `➤ ${i.uso.replace(/\{p\}/g, p)}`,
      ],
    })));
  },
};
