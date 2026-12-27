import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { downloadContentFromMessage, unwrapMessageContent } from "../../../lib/baileys.js";
import { midiaParaStickerWebp } from "../../../ajudantes/sticker_converter.js";
import { agendarFigAntispam } from "../../../sistemas/fig_antispam.js";






// ── Resolve a mensagem alvo e seu tipo (imagem/video) ┣━━━━━━━━━━━━━━
// Usa quotedType do ctx (que já resolve viewOnce, documentWithCaption, etc.)
function resolverMidia(ctx) {
  const { msg, quotedMsg, temCitacao, eFoto, eVideo, quotedType } = ctx;

  if (temCitacao) {
    // quotedType já resolvido pelo context.js: "imagem", "video", "documento"
    if (quotedType === "imagem") {
      // Tenta todos os campos possíveis de imagem
      const chaves = ["imageMessage", "documentMessage", "documentWithCaptionMessage", "ephemeralMessage"];
      for (const c of chaves) {
        if (quotedMsg?.[c]) {
          const mime = quotedMsg[c]?.mimetype || "";
          if (c === "documentWithCaptionMessage") {
            const inner = quotedMsg[c]?.message?.documentMessage;
            if (inner) return { tipo: "image", msgObj: inner, downloadTipo: "document" };
          }
          if (mime === "image/gif") {
            return { tipo: "video", msgObj: quotedMsg[c], downloadTipo: "document" };
          }
          if (mime.startsWith("image/") || c === "imageMessage") {
            return { tipo: "image", msgObj: quotedMsg[c], downloadTipo: c === "imageMessage" ? "image" : "document" };
          }
        }
      }
      // fallback: unwrap
      const unwrapped = unwrapMessageContent(quotedMsg || {});
      if (unwrapped?.imageMessage) return { tipo: "image", msgObj: unwrapped.imageMessage, downloadTipo: "image" };
    }

    if (quotedType === "video") {
      const chaves = ["videoMessage", "documentMessage", "documentWithCaptionMessage", "ptvMessage"];
      for (const c of chaves) {
        if (quotedMsg?.[c]) {
          const mime = quotedMsg[c]?.mimetype || "";
          if (c === "documentWithCaptionMessage") {
            const inner = quotedMsg[c]?.message?.documentMessage;
            if (inner) return { tipo: "video", msgObj: inner, downloadTipo: "document" };
          }
          if (mime.startsWith("video/") || mime === "image/gif" || c === "videoMessage" || c === "ptvMessage") {
            return { tipo: "video", msgObj: quotedMsg[c], downloadTipo: c === "videoMessage" || c === "ptvMessage" ? "video" : "document" };
          }
        }
      }
      // fallback: unwrap
      const unwrapped = unwrapMessageContent(quotedMsg || {});
      if (unwrapped?.videoMessage) return { tipo: "video", msgObj: unwrapped.videoMessage, downloadTipo: "video" };
    }

    // documento genérico: verifica mimetype
    if (quotedType === "documento" || quotedMsg?.documentMessage || quotedMsg?.documentWithCaptionMessage) {
      const docMsg = quotedMsg?.documentMessage
        || quotedMsg?.documentWithCaptionMessage?.message?.documentMessage;
      if (docMsg) {
        const mime = docMsg.mimetype || "";
        if (mime === "image/gif" || mime.startsWith("video/")) return { tipo: "video", msgObj: docMsg, downloadTipo: "document" };
        if (mime.startsWith("image/")) return { tipo: "image", msgObj: docMsg, downloadTipo: "document" };
      }
    }

    return null;
  }

  // Sem citação: mídia enviada junto com o comando
  if (eFoto) {
    const msgObj = msg.message?.imageMessage || msg.message?.documentMessage;
    return { tipo: "image", msgObj, downloadTipo: eFoto ? "image" : "document" };
  }
  if (eVideo) {
    const msgObj = msg.message?.videoMessage || msg.message?.ptvMessage;
    return { tipo: "video", msgObj, downloadTipo: "video" };
  }
  const docObj = msg.message?.documentMessage
    || msg.message?.documentWithCaptionMessage?.message?.documentMessage;
  if (docObj) {
    const mime = docObj.mimetype || "";
    if (mime === "image/gif" || mime.startsWith("video/")) return { tipo: "video", msgObj: docObj, downloadTipo: "document" };
    if (mime.startsWith("image/")) return { tipo: "image", msgObj: docObj, downloadTipo: "document" };
  }

  return null;
}

export default {
  nome: "sticker",
  aliases: ["fig", "figurinha", "s", "stk"],
  soGrupo: false,

  executar: async (ctx) => {
    const { conn, msg, jid, temCitacao, quotedMsg, autorNome } = ctx;

    if (temCitacao && quotedMsg?.stickerMessage) {
      return ctx.reply(__rmd_wrap("🩷 Para converter figurinha em imagem, use `!toimg` citando ela."));
    }

    const midia = resolverMidia(ctx);

    if (!midia) {
      return ctx.reply(__rmd_wrap(
        `╭── 🖼️ *FIGURINHA* ┣━━━━━━━━━━━━━━╮\n` +
        `├› Envie ou cite uma imagem,\n` +
        `├› vídeo ou GIF e use:\n` +
        `├› ${ctx.prefixo}s\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    if (midia.tipo === "image" && agendarFigAntispam({ ctx, midia })) {
      return;
    }

    try {
      await ctx.react("⏳");

      const stream = await downloadContentFromMessage(midia.msgObj, midia.downloadTipo);
      const chunks = [];
      for await (const c of stream) chunks.push(c);
      const buffer = Buffer.concat(chunks);
      if (!buffer.length) throw new Error("Mídia vazia.");

      const resultado = await midiaParaStickerWebp(buffer, midia.tipo, {
        pack:   "🩷 Rayssa MD",
        author: `${autorNome || "Rayssa MD"}`,
        emojis: ["🩷"],
        mimetype: midia.msgObj?.mimetype || "",
        duracao: midia.msgObj?.seconds || midia.msgObj?.duration || 0,
      });

      await conn.sendMessage(
        jid,
        { sticker: resultado.buffer, mimetype: "image/webp", isAnimated: resultado.animado },
        { quoted: msg },
      );
      await ctx.react("✅");

    } catch (e) {
      await ctx.react("❌");
      const detalhe = (e.message || e).toString().slice(0, 120);
      ctx.reply(__rmd_wrap(`🩷 Erro ao criar figurinha. ${detalhe}`)).catch(() => {});
    }
  },
};
