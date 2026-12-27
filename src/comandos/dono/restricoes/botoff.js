import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { setBotOff } from "../../../sistemas/restricoes.js";
import { box } from "../../../sistemas/box.js";





export default {
  nome: "botoff",
  executar: async (ctx) => {
    setBotOff(true);
    await ctx.reply(__rmd_wrap(box("🛑 BOT RESTRITO", [
      "👑 modo dono ativado",
      "",
      "🔒 apenas os donos",
      "conseguem usar o bot.",
    ])));
  },
};
