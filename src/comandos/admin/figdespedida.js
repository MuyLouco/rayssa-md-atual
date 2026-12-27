import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { downloadContentFromMessage } from "../../lib/baileys.js";
import { setGroupConfig } from "../../banco/db.js";
import { salvarFig } from "../../ajudantes/desp_fig.js";






export default {
  nome: "figdespedida",
  aliases: ["figsaiu", "setfigdespedida", "stickerdespedida"],
  soGrupo: true,
  executar: async (ctx) => {
    if (!ctx.temCitacao || !ctx.quotedMsg?.stickerMessage) {
      return ctx.reply(__rmd_wrap(
        `╭── 🩷 *FIG DESPEDIDA* ┣━━━━━━━━━━━━━━╮\n` +
        `├› *Cite uma figurinha* e use:\n` +
        `├› ${ctx.prefixo}figdespedida <fake msg da pessoa>\n┃\n` +
        `├› A figurinha é enviada quando alguém\n` +
        `├› sai (com despedida3 ativo), respondendo\n` +
        `├› uma *fake msg* atribuída a quem saiu\n` +
        `├› (assim a fig "marca" a pessoa).\n┃\n` +
        `├› Vars: #numero# #nome# #nomedogp# ...\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    try {
      await ctx.react("⏳");
      const stream = await downloadContentFromMessage(ctx.quotedMsg.stickerMessage, "sticker");
      const chunks = [];
      for await (const c of stream) chunks.push(c);
      const buf = Buffer.concat(chunks);
      if (!buf.length) throw new Error("figurinha vazia");

      salvarFig(ctx.jid, buf);

      const fake = ctx.args.join(" ").trim();
      if (fake) setGroupConfig(ctx.jid, "fakemsgdesp", fake);

      setGroupConfig(ctx.jid, "despedida3", "on");
      await ctx.react("✅");
      return ctx.reply(__rmd_wrap(
        `🩷 Figurinha de despedida *salva*! ✅\n` +
        (fake ? `Fake msg: ${fake}\n` : `_(usando fake msg padrão — defina com ${ctx.prefixo}fakemensagem)_\n`) +
        `Despedida 3 *ativada*. ✅`
      ));
    } catch (e) {
      await ctx.react("❌");
      return ctx.reply(__rmd_wrap("🩷 Erro ao salvar a figurinha. Tente citar outra figurinha."));
    }
  },
};
