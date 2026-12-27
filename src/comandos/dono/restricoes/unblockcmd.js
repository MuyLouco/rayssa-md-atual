import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { removeBlockGlobal } from "../../../sistemas/restricoes.js";
import { box } from "../../../sistemas/box.js";




function limpar(c) { return String(c || "").toLowerCase().replace(/^!+/, ""); }

export default {
  nome: "unblockcmd",
  executar: async (ctx) => {
    const cmd = limpar(ctx.args[0]);
    if (!cmd) return ctx.reply(__rmd_wrap(`🩷 use: *${ctx.prefixo}unblockcmd <comando>*`));
    removeBlockGlobal(cmd);
    await ctx.reply(__rmd_wrap(box("🌍 BLOQUEIO REMOVIDO", [
      "✅ comando:",
      `➤ !${cmd}`,
      "",
      "liberado globalmente.",
    ])));
  },
};
