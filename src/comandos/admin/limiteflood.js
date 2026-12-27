import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { setConfig } from "../../banco/db.js";




export default {
  nome: "limiteflood", aliases: ["floodlimite", "setflood"],
  executar: async (ctx) => {
    const msgs = parseInt(ctx.args[0]);
    const segs = parseInt(ctx.args[1]);
    if (!msgs || !segs || msgs < 1 || segs < 1) {
      return ctx.reply(__rmd_wrap(
        `╭── ⚙️ *LIMITE FLOOD* ┣━━━━━━━━━━━━━━╮\n` +
        `├› Use: ${ctx.prefixo}limiteflood <msgs> <segs>\n` +
        `├› Ex:  ${ctx.prefixo}limiteflood 5 10\n` +
        `├› (5 mensagens em 10 segundos)\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }
    setConfig("flood_max",   String(msgs));
    setConfig("flood_tempo", String(segs * 1000));
    return ctx.reply(__rmd_wrap(
      `╭── ⚙️ *LIMITE FLOOD* ┣━━━━━━━━━━━━━━╮\n` +
      `├› ✅ ${msgs} msgs / ${segs}s\n` +
      `╰┣━━━━━━━━━━━━━━╯`
    ));
  },
};
