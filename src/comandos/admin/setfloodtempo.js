import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { setConfig } from "../../banco/db.js";



export default {
  nome: "setfloodtempo", aliases: ["floodtempo", "floodwindow"], soGrupo: false,
  executar: async (ctx) => {
    const n = parseInt(ctx.args[0]);
    if (!n || n < 1) return ctx.reply(__rmd_wrap(
      `╭── ⚙️ *SETFLOODTEMPO* ───────╮\n` +
      `├› Use: ${ctx.prefixo}setfloodtempo <segundos>\n` +
      `├› Ex:  ${ctx.prefixo}setfloodtempo 5\n` +
      `├› (janela em segundos)\n` +
      `╰┣━━━━━━━━━━━━━━╯`
    ));
    setConfig("flood_tempo", String(n * 1000));
    await ctx.reply(__rmd_wrap(`🩷 Janela de flood alterada para *${n} segundo(s)*. ✅`));
  },
};
