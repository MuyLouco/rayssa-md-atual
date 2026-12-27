import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { setBlockGlobal } from "../../../sistemas/restricoes.js";
import { comandos } from "../../handler.js";
import { box } from "../../../sistemas/box.js";





function limpar(c) { return String(c || "").toLowerCase().replace(/^!+/, ""); }

export default {
  nome: "blockcmd",
  executar: async (ctx) => {
    const cmd = limpar(ctx.args[0]);
    if (!cmd) return ctx.reply(__rmd_wrap(`🩷 use: *${ctx.prefixo}blockcmd <comando>*`));
    if (!comandos.has(cmd)) return ctx.reply(__rmd_wrap(`🩷 comando *!${cmd}* não existe.`));
    setBlockGlobal(cmd);
    await ctx.reply(__rmd_wrap(box("🌍 BLOQUEIO GLOBAL", [
      "⚠️ comando:",
      `➤ !${cmd}`,
      "",
      "🔒 bloqueado no bot inteiro.",
    ])));
  },
};
