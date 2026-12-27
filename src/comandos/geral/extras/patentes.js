import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { listaPatentes } from "../../../sistemas/nofap.js";

export default {
  nome: "patentes",
  aliases: ["patentesnofap", "nofappatentes"],
  executar: async (ctx) => {
    const linhas = listaPatentes().map(p => `${String(p.dias).padStart(2, "0")}d • ${p.nome} ${p.emoji}`);
    return ctx.reply(__rmd_wrap(
      `🎖️ *PATENTES NOFAP*\n\n${linhas.join("\n")}\n\n_Conta por dias completos desde o seu cadastro._`
    ));
  },
};
