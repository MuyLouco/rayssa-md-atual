import { wrapReply as __rmd_wrap } from "../nucleo/ui_visual.js";
import { downloadContentFromMessage } from "../lib/baileys.js";
import { getGroupConfig } from "../banco/db.js";
import { unwrapMessageContent } from "../ferramentas/utils.js";
import { logger } from "../ferramentas/logger.js";
import { transcreverAudio, LIMITE_BYTES } from "../comandos/geral/midia/totext.js";


// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — filtros/autotranscricao.js              \\
//   Transcreve automaticamente áudios enviados no grupo.  \\
//   Adapted By Gerson — adaptado para a Rayssa MD       \\
// ════════════════════════════════════════════════════════ \\







function getAutotranscricao(jid) {
  return getGroupConfig(jid, "autotranscricao", "off") === "on";
}

async function checkAutoTranscricao(ctx) {
  if (!ctx.eGrupo)               return false;
  if (!getAutotranscricao(ctx.jid)) return false;
  if (!ctx.eAudio)               return false;

  try {
    const src          = unwrapMessageContent(ctx.msg.message || {});
    const audioMessage = src?.audioMessage || src?.pttMessage;
    if (!audioMessage) return false;

    // Ignora áudios maiores que 2MB
    if (audioMessage.fileLength > LIMITE_BYTES) return false;

    const stream = await downloadContentFromMessage(audioMessage, "audio");
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    const audioBuffer = Buffer.concat(chunks);

    const texto = await transcreverAudio(audioBuffer);
    if (texto) await ctx.reply(__rmd_wrap(texto));

  } catch (e) {
    logger.error(`[AUTO-TRANSCRICAO] ${e.message}`);
  }

  return false; // não bloqueia o pipeline
}

export { checkAutoTranscricao, getAutotranscricao };
