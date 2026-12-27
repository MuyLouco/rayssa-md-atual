import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { removeBlockGrupo } from "../../../sistemas/restricoes.js";
import { box } from "../../../sistemas/box.js";




function limpar(c) { return String(c || "").toLowerCase().replace(/^!+/, ""); }

export default {
  nome: "unblockcmdgp",
  executar: async (ctx) => {
    if (!ctx.eGrupo) return ctx.reply(__rmd_wrap("🩷 use em um grupo."));
    const cmd = limpar(ctx.args[0]);
    if (!cmd) return ctx.reply(__rmd_wrap(`🩷 use: *${ctx.prefixo}unblockcmdgp <comando>*`));
    removeBlockGrupo(ctx.jid, cmd);
    await ctx.reply(__rmd_wrap(box("🔓 COMANDO LIBERADO", [
      "✅ comando:",
      `➤ !${cmd}`,
      "",
      "liberado novamente",
      "neste grupo.",
    ])));
  },
};
