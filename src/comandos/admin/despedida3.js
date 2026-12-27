import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { getGroupConfig, setGroupConfig } from "../../banco/db.js";
import { temFig } from "../../ajudantes/desp_fig.js";





export default {
  nome: "despedida3",
  aliases: ["saida3", "byefig", "despfig", "tchaufig"],
  soGrupo: true,
  executar: async (ctx) => {
    const op = (ctx.args[0] || "").toLowerCase();
    const ativo = getGroupConfig(ctx.jid, "despedida3", "off") === "on";
    const temFigurinha = temFig(ctx.jid);

    if (!op) {
      const fake = getGroupConfig(ctx.jid, "fakemsgdesp", "");
      return ctx.reply(__rmd_wrap(
        `╭── 🩷 *DESPEDIDA 3 (figurinha)* ╮\n` +
        `├› Status: ${ativo ? "✅ Ativo" : "❌ Inativo"}\n` +
        `├› Figurinha: ${temFigurinha ? "✅ definida" : "❌ não definida"}\n┃\n` +
        `├› ${ctx.prefixo}despedida3 1   ativar\n` +
        `├› ${ctx.prefixo}despedida3 0   desativar\n┃\n` +
        `├› Quando alguém sai, o bot envia a\n` +
        `├› figurinha *respondendo* uma fake msg\n` +
        `├› da pessoa que saiu — assim a fig já\n` +
        `├› marca ela automaticamente.\n┃\n` +
        `├› Definir fig + fake msg num comando só:\n` +
        `├› cite uma figurinha e use\n` +
        `├› ${ctx.prefixo}figdespedida <fake msg>\n┃\n` +
        `├› Alterar só a fake msg depois:\n` +
        `├› ${ctx.prefixo}fakemensagem <texto>\n┃\n` +
        `├› Fake msg atual: ${fake || "_(padrão)_"}\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    if (op === "1") {
      if (!temFigurinha) {
        return ctx.reply(__rmd_wrap(`🩷 Defina a figurinha primeiro: cite uma figurinha e use \`${ctx.prefixo}figdespedida <fake msg>\`.`));
      }
      setGroupConfig(ctx.jid, "despedida3", "on");
      return ctx.reply(__rmd_wrap("🩷 Despedida *com figurinha* ativada. ✅"));
    }
    if (op === "0") {
      setGroupConfig(ctx.jid, "despedida3", "off");
      return ctx.reply(__rmd_wrap("🩷 Despedida *com figurinha* desativada. ✅"));
    }
    return ctx.reply(__rmd_wrap(`🩷 Use: ${ctx.prefixo}despedida3 1 / 0`));
  },
};
