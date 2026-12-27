import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { downloadContentFromMessage } from "../../../lib/baileys.js";


export default {
  nome: "toimg", aliases: ["paraimagem", "figurinhaimg", "simg"], soGrupo: false,
  executar: async (ctx) => {
    if (!ctx.temCitacao || !ctx.quotedMsg?.stickerMessage)
      return ctx.reply(__rmd_wrap("🩷 Cite uma *figurinha* para converter em imagem."));
    try {
      await ctx.react("⏳");
      
      const stream = await downloadContentFromMessage(ctx.quotedMsg.stickerMessage, "sticker");
      const chunks = [];
      for await (const chunk of stream) chunks.push(chunk);
      await ctx.conn.sendMessage(ctx.jid, {
        image: Buffer.concat(chunks), caption: "🩷 Aqui está!",
      }, { quoted: ctx.msg });
      await ctx.react("✅");
    } catch {
      await ctx.react("❌");
      await ctx.reply(__rmd_wrap("🩷 Erro ao converter. Tente novamente."));
    }
  },
};
