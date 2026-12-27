import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { setConfig } from "../../banco/db.js";



export default {
  nome: "setfloodmax", aliases: ["floodmax"], soGrupo: false,
  executar: async (ctx) => {
    const n = parseInt(ctx.args[0]);
    if (!n || n < 1) return ctx.reply(__rmd_wrap(
      `╭── ⚙️ *SETFLOODMAX* ┣━━━━━━━━━━━━━━╮\n` +
      `├› Use: ${ctx.prefixo}setfloodmax <número>\n` +
      `├› Ex:  ${ctx.prefixo}setfloodmax 5\n` +
      `├› (qtd. máx. de msgs na janela)\n` +
      `╰┣━━━━━━━━━━━━━━╯`
    ));
    setConfig("flood_max", String(n));
    await ctx.reply(__rmd_wrap(`🩷 Limite de flood alterado para *${n} msgs* na janela. ✅`));
  },
};
