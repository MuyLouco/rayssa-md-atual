import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { isMultiprefixoAtivo, ativarMultiprefixo, adicionarPrefixo, MAX_LEN } from "../../ferramentas/prefixos.js";




export default {
  nome: "addprefixo",
  aliases: ["addpref", "addprefix"],
  soGrupo: true,
  executar: async (ctx) => {
    if (!ctx.eDono && !ctx.eAdminGrupo && !ctx.eAdminBot) {
      return ctx.reply(__rmd_wrap("🩷 Apenas *dono* ou *admin* pode usar este comando."));
    }

    const np = (ctx.args[0] || "").trim();
    if (!np) {
      return ctx.reply(__rmd_wrap(
        `🩷 Use: *${ctx.prefixoUsado || ctx.prefixo}addprefixo <símbolo>*\n` +
        `Ex: ${ctx.prefixoUsado || ctx.prefixo}addprefixo #\n` +
        `(máximo ${MAX_LEN} caracteres)`
      ));
    }

    // Ativa multiprefixo automaticamente se ainda não estiver
    if (!isMultiprefixoAtivo(ctx.from)) ativarMultiprefixo(ctx.from);

    const r = adicionarPrefixo(ctx.from, np);
    if (!r.ok) return ctx.reply(__rmd_wrap(`🩷 ${r.erro}`));

    return ctx.reply(__rmd_wrap(
      "╭┣━━━━━━━━━━━━━━〔 ➕ *PREFIXO ADICIONADO* 〕┣━━━━━━━━━━━━━━╮\n" +
      "┃\n" +
      "├› 🩷 novo prefixo:\n" +
      `├› 👉 *${np}*\n` +
      "┃\n" +
      "╰┣━━━━━━━━━━━━━━╯"
    ));
  },
};
