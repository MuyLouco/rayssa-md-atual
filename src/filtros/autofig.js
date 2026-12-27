import { downloadContentFromMessage } from "../lib/baileys.js";
import { getAutofig } from "../banco/db.js";
import { unwrapMessageContent } from "../ferramentas/utils.js";
import { logger } from "../ferramentas/logger.js";
import { midiaParaStickerWebp } from "../ajudantes/sticker_converter.js";
import { agendarFigAntispam } from "../sistemas/fig_antispam.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — filtros/autofig.js                         \\
//   Converte foto/vídeo enviados no grupo em figurinha.    \\
//   • Imagens passam pelo antispam (debounce + pack).      \\
//   • Vídeo/GIF continuam no fluxo direto.                 \\
// ════════════════════════════════════════════════════════ \\

function getMediaMessage(msg, tipo) {
  const src = unwrapMessageContent(msg.message || {});
  const mapa = {
    image: "imageMessage",
    video: "videoMessage",
    audio: "audioMessage",
    document: "documentMessage",
    sticker: "stickerMessage",
  };
  return src?.[mapa[tipo]] || null;
}

async function checkAutoFig(ctx) {
  if (!ctx.eGrupo) return false;
  if (!getAutofig(ctx.jid)) return false;
  if (!ctx.eFoto && !ctx.eVideo) return false;
  if (ctx.texto && ctx.texto.startsWith(ctx.prefixo)) return false;

  try {
    const tipo  = ctx.eFoto ? "image" : "video";
    const mediaMsg = getMediaMessage(ctx.msg, tipo);
    if (!mediaMsg) return false;

    // ── Imagens: enfileira no antispam (debounce 5s, ≥3 vira pack) ──
    if (tipo === "image") {
      const midia = { tipo: "image", msgObj: mediaMsg, downloadTipo: "image" };
      if (agendarFigAntispam({ ctx, midia })) return false;
    }

    const stream = await downloadContentFromMessage(mediaMsg, tipo);
    const chunks = [];
    for await (const c of stream) chunks.push(c);
    const buffer = Buffer.concat(chunks);
    if (!buffer.length) return false;

    const resultado = await midiaParaStickerWebp(buffer, ctx.eFoto ? "image" : "video", {
      pack: "🩷 Rayssa MD",
      author: ctx.autorNome || "Rayssa MD",
      emojis: ["🩷"],
      mimetype: mediaMsg?.mimetype || "",
      duracao: mediaMsg?.seconds || mediaMsg?.duration || 0,
    });
    await ctx.conn.sendMessage(
      ctx.jid,
      { sticker: resultado.buffer, mimetype: "image/webp", isAnimated: resultado.animado },
      { quoted: ctx.msg },
    );
  } catch (e) {
    logger.error(`[AUTOFIG] ${e.message}`);
  }
  return false;
}

export { checkAutoFig };
