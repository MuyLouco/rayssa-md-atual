import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { setBotOff } from "../../../sistemas/restricoes.js";
import { box } from "../../../sistemas/box.js";





export default {
  nome: "boton",
  executar: async (ctx) => {
    setBotOff(false);
    await ctx.reply(__rmd_wrap(box("✅ BOT LIBERADO", [
      "🩷 o bot voltou",
      "ao funcionamento normal.",
    ])));
  },
};
