import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { isMultiprefixoAtivo, ativarMultiprefixo, desativarMultiprefixo, getPrefixosGrupo } from "../../ferramentas/prefixos.js";




export default {
  nome: "multiprefixo",
  aliases: ["multipref"],
  soGrupo: true,
  executar: async (ctx) => {
    if (!ctx.eDono && !ctx.eAdminGrupo && !ctx.eAdminBot) {
      return ctx.reply(__rmd_wrap("🩷 Apenas *dono* ou *admin* pode usar este comando."));
    }

    const arg = (ctx.args[0] || "").toLowerCase();

    if (arg === "0") {
      desativarMultiprefixo(ctx.from);
      return ctx.reply(__rmd_wrap(
        "╭┣━━━━━━━━━━━━━━〔 ⚙️ *MULTIPREFIXO* 〕┣━━━━━━━━━━━━━━╮\n" +
        "┃\n" +
        "├› 🩷 multiprefixo *desativado* nesse grupo\n" +
        "├› 👉 voltando ao prefixo padrão *!* \n" +
        "┃\n" +
        "╰┣━━━━━━━━━━━━━━╯"
      ));
    }

    if (isMultiprefixoAtivo(ctx.from)) {
      const lista = getPrefixosGrupo(ctx.from).map((p) => `├› ➤ ${p}`).join("\n");
      return ctx.reply(__rmd_wrap(
        "╭┣━━━━━━━━━━━━━━〔 ⚙️ *MULTIPREFIXO* 〕┣━━━━━━━━━━━━━━╮\n" +
        "┃\n" +
        "├› 🩷 multiprefixo já está *ativo* nesse grupo\n" +
        "┃\n" +
        `${lista}\n` +
        "┃\n" +
        "├› ➕ adicionar: *!addprefixo*\n" +
        "├› ➖ remover:   *!rmprefixo*\n" +
        "├› 📜 listar:    *!listprefixo*\n" +
        "├› ⛔ desativar: *!multiprefixo off*\n" +
        "┃\n" +
        "╰┣━━━━━━━━━━━━━━╯"
      ));
    }

    ativarMultiprefixo(ctx.from);
    return ctx.reply(__rmd_wrap(
      "╭┣━━━━━━━━━━━━━━〔 ⚙️ *MULTIPREFIXO* 〕┣━━━━━━━━━━━━━━╮\n" +
      "┃\n" +
      "├› 🩷 multiprefixo *ativado* nesse grupo\n" +
      "┃\n" +
      "├› ➕ adicionar: *!addprefixo*\n" +
      "├› ➖ remover:   *!rmprefixo*\n" +
      "├› 📜 listar:    *!listprefixo*\n" +
      "┃\n" +
      "╰┣━━━━━━━━━━━━━━╯"
    ));
  },
};
