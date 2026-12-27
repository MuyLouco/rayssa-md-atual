import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { getGroupConfig, setGroupConfig, getLegenda } from "../../banco/db.js";




export default {
  nome: "despedida2",
  aliases: ["saida2", "byefoto", "despfoto", "tchaufoto"],
  soGrupo: true,
  executar: async (ctx) => {
    const op = (ctx.args[0] || "").toLowerCase();
    const ativo = getGroupConfig(ctx.jid, "despedida2", "off") === "on";

    if (!op) {
      const leg = getLegenda(ctx.jid, "legendasaiu2", "");
      return ctx.reply(__rmd_wrap(
        `╭── 🖼️ *DESPEDIDA 2 (foto)* ─╮\n` +
        `├› Status: ${ativo ? "✅ Ativo" : "❌ Inativo"}\n┃\n` +
        `├› ${ctx.prefixo}despedida2 1   ativar\n` +
        `├› ${ctx.prefixo}despedida2 0   desativar\n┃\n` +
        `├› Puxa a *foto* de quem saiu, igual\n` +
        `├› ao bemvindo2.\n┃\n` +
        `├› Legenda: ${ctx.prefixo}legendasaiu2 <texto>\n` +
        `├› Atual: ${leg || "_(padrão)_"}\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    if (op === "1") {
      setGroupConfig(ctx.jid, "despedida2", "on");
      return ctx.reply(__rmd_wrap("🩷 Despedida *com foto* ativada. ✅\nLegenda: `" + ctx.prefixo + "legendasaiu2 <texto>`"));
    }
    if (op === "0") {
      setGroupConfig(ctx.jid, "despedida2", "off");
      return ctx.reply(__rmd_wrap("🩷 Despedida *com foto* desativada. ✅"));
    }
    return ctx.reply(__rmd_wrap(`🩷 Use: ${ctx.prefixo}despedida2 1 / 0`));
  },
};
