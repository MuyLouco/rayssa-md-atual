import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { config } from "../../ferramentas/config.js";


// ════════════════════════════════════════════════════════ \\
//      RAYSSA MD — commands/dono/novoprefixo.js          \\
//   Altera o prefixo global do bot (salvo em SQLite)       \\
// ════════════════════════════════════════════════════════ \\



export default {
  nome: "novoprefixo",
  aliases: ["setprefix", "newprefix", "mudarprefix"],
  soGrupo: false,
  executar: async (ctx) => {
    const np = ctx.args[0];
    if (!np || np.length > 3) {
      return ctx.reply(__rmd_wrap(
        `╭── ⚙️ *NOVO PREFIXO* ┣━━━━━━━━━━━━━━╮\n` +
        `├› Use: ${ctx.prefixo}novoprefixo <símbolo>\n` +
        `├› Ex:  ${ctx.prefixo}novoprefixo /\n` +
        `├› Ex:  ${ctx.prefixo}novoprefixo .\n` +
        `├› (máximo 3 caracteres)\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }
    const antigo = config.prefix;
    config.prefix = np;
    await ctx.reply(__rmd_wrap(
      `╭── ✅ *PREFIXO ALTERADO* ────╮\n` +
      `├› Antigo: \`${antigo}\`\n` +
      `├› Novo:   \`${np}\`\n` +
      `├› Use ${np}menu para testar.\n` +
      `╰┣━━━━━━━━━━━━━━╯`
    ));
  },
};
