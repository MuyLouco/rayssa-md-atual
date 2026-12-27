import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { removerPrefixo } from "../../ferramentas/prefixos.js";




export default {
  nome: "rmprefixo",
  aliases: ["rmpref", "rmprefix", "delprefixo"],
  soGrupo: true,
  executar: async (ctx) => {
    if (!ctx.eDono && !ctx.eAdminGrupo && !ctx.eAdminBot) {
      return ctx.reply(__rmd_wrap("🩷 Apenas *dono* ou *admin* pode usar este comando."));
    }

    const np = (ctx.args[0] || "").trim();
    if (!np) {
      return ctx.reply(__rmd_wrap(
        `🩷 Use: *${ctx.prefixoUsado || ctx.prefixo}rmprefixo <símbolo>*`
      ));
    }

    const r = removerPrefixo(ctx.from, np);
    if (!r.ok) return ctx.reply(__rmd_wrap(`🩷 ${r.erro}`));

    return ctx.reply(__rmd_wrap(
      "╭┣━━━━━━━━━━━━━━〔 ➖ *PREFIXO REMOVIDO* 〕┣━━━━━━━━━━━━━━╮\n" +
      "┃\n" +
      "├› 🩷 removido:\n" +
      `├› 👉 *${np}*\n` +
      "┃\n" +
      "╰┣━━━━━━━━━━━━━━╯"
    ));
  },
};
