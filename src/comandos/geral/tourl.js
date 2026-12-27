
import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { downloadContentFromMessage } from "../../lib/baileys.js";
import { uploadParaCloudpaniel } from "../../sistemas/uploadImagem.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/geral/tourl.js                     \\
//   Converte uma mídia citada (ou enviada) em um link.      \\
//   Aceita imagem, vídeo, áudio, figurinha e documento.     \\
//   Uso: !tourl (citando ou enviando a mídia)                \\
// ════════════════════════════════════════════════════════ \\

function extrairMedia(ctx) {
  const alvo = ctx.temCitacao ? ctx.quotedMsg : ctx.msg?.message;
  if (!alvo) return null;

  if (alvo.imageMessage) return { mediaMsg: alvo.imageMessage, tipo: "image" };
  if (alvo.videoMessage) return { mediaMsg: alvo.videoMessage, tipo: "video" };
  if (alvo.ptvMessage) return { mediaMsg: alvo.ptvMessage, tipo: "video" };
  if (alvo.audioMessage) return { mediaMsg: alvo.audioMessage, tipo: "audio" };
  if (alvo.pttMessage) return { mediaMsg: alvo.pttMessage, tipo: "audio" };
  if (alvo.stickerMessage) return { mediaMsg: alvo.stickerMessage, tipo: "sticker" };
  if (alvo.documentMessage) return { mediaMsg: alvo.documentMessage, tipo: "document" };
  return null;
}

export default {
  nome: "tourl",
  aliases: ["paraurl", "midiaurl"],
  desc: "Converte uma mídia citada em um link (URL) 🔗",
  categoria: "geral",

  async executar(ctx) {
    const resultado = extrairMedia(ctx);
    if (!resultado) {
      return ctx.reply(__rmd_wrap(
        `🩷 Responda a uma mídia (imagem, vídeo, áudio, figurinha ou documento) com *${ctx.prefixo}tourl*.`
      ));
    }

    await ctx.react("⏳");

    try {
      const stream = await downloadContentFromMessage(resultado.mediaMsg, resultado.tipo);
      const chunks = [];
      for await (const chunk of stream) chunks.push(chunk);
      const buffer = Buffer.concat(chunks);
      if (!buffer.length) throw new Error("Mídia vazia, não foi possível baixar.");

      const url = await uploadParaCloudpaniel(buffer);

      await ctx.reply(__rmd_wrap(`🔗 *Link da mídia:*\n${url}`));
      await ctx.react("✅");
    } catch (e) {
      await ctx.react("❌");
      await ctx.reply(__rmd_wrap(`🩷 Erro ao gerar o link: _${e.message}_`));
    }
  },
};
