import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { comandos } from "../../handler.js";
import { card } from "../../../ajudantes/visual.js";


// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/atividade/totalcmd.js
//   Visual System v5.0 (WA-safe)
// ════════════════════════════════════════════════════════




export default {
  nome: "totalcmd",
  aliases: ["qtdcmd", "totalcomandos"],
  executar: async (ctx) => {
    const unicos = new Set();
    for (const [, cmd] of comandos) unicos.add(cmd.nome);

    await ctx.reply(__rmd_wrap(card({
      titulo: "TOTAL DE COMANDOS",
      emoji:  "📊",
      linhas: [
        `🤖 Comandos únicos: *${unicos.size}*`,
        `📝 Aliases totais:  *${comandos.size}*`,
      ],
    })));
  },
};
