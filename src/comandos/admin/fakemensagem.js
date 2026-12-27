import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { getGroupConfig, setGroupConfig, delGroupConfig } from "../../banco/db.js";




export default {
  nome: "fakemensagem",
  aliases: ["fakemsg", "fakemensagemdespedida", "fakemsgsaiu"],
  soGrupo: true,
  executar: async (ctx) => {
    const txt = ctx.args.join(" ").trim();

    if (!txt) {
      const atual = getGroupConfig(ctx.jid, "fakemsgdesp", "");
      return ctx.reply(__rmd_wrap(
        `╭── 🩷 *FAKE MENSAGEM* ┣━━━━━━━━━━━━━━╮\n` +
        `├› Atual: ${atual || "_(padrão)_"}\n┃\n` +
        `├› Use: ${ctx.prefixo}fakemensagem <texto>\n┃\n` +
        `├› Esse texto vira uma *fake msg* da\n` +
        `├› pessoa que saiu — o bot responde\n` +
        `├› ela com a figurinha (despedida3).\n` +
        `├› ${ctx.prefixo}fakemensagem off  → remover\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    if (txt.toLowerCase() === "off") {
      delGroupConfig(ctx.jid, "fakemsgdesp");
      return ctx.reply(__rmd_wrap("🩷 Fake mensagem *removida*. ✅"));
    }

    setGroupConfig(ctx.jid, "fakemsgdesp", txt);
    return ctx.reply(__rmd_wrap(`🩷 Fake mensagem definida. ✅\n\n${txt}`));
  },
};
