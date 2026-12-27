import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { getGroupConfig, setGroupConfig } from "../../banco/db.js";




export default {
  nome: "solicitacao",
  aliases: ["solicitação", "avisosolicitacao", "avisosolicitação", "solicitacaoaviso"],
  soGrupo: true,
  executar: async (ctx) => {
    const op = (ctx.args[0] || "").toLowerCase();
    const ativo = getGroupConfig(ctx.jid, "solicitacao", "off") === "on";

    if (!op) {
      return ctx.reply(__rmd_wrap(
        `╭── 🚪 *AVISO DE SOLICITAÇÕES* ╮\n` +
        `├› Status: ${ativo ? "✅ Ativo" : "❌ Inativo"}\n┃\n` +
        `├› ${ctx.prefixo}solicitacao on   ativar\n` +
        `├› ${ctx.prefixo}solicitacao off  desativar\n┃\n` +
        `├› Quando alguém pedir pra entrar,\n` +
        `├› o bot avisa com botões\n` +
        `├› *Aceitar* / *Recusar*.\n┃\n` +
        `├› Ver pendentes: ${ctx.prefixo}solicitacoes\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    if (op === "1") {
      setGroupConfig(ctx.jid, "solicitacao", "on");
      return ctx.reply(__rmd_wrap("🩷 Aviso de solicitações *ativado*. ✅\nVou avisar quando alguém pedir pra entrar."));
    }
    if (op === "0") {
      setGroupConfig(ctx.jid, "solicitacao", "off");
      return ctx.reply(__rmd_wrap("🩷 Aviso de solicitações *desativado*. ✅"));
    }
    return ctx.reply(__rmd_wrap(`🩷 Use: ${ctx.prefixo}solicitacao 1 / 0`));
  },
};
