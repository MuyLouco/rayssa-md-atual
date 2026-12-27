import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { resolverJidParticipante } from "../../../ajudantes/grupo_helpers.js";
import { downloadContentFromMessage } from "../../../lib/baileys.js";


// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/msg/citar.js (v2.4)
//   Baixa a mídia citada em Buffer e reenvia como mídia
//   nova — garante integridade total (especialmente em
//   áudios PTT que ficavam corrompidos no reupload por
//   URL+mediaKey). Preserva ptt/seconds/waveform.
//   LID: usa resolverJidParticipante para menções certas.
// ════════════════════════════════════════════════════════




// Baixa stream → Buffer
async function _baixarBuffer(msgObj, tipo) {
  const stream = await downloadContentFromMessage(msgObj, tipo);
  const chunks = [];
  for await (const c of stream) chunks.push(c);
  return Buffer.concat(chunks);
}

export default {
  nome: "citar", aliases: ["cite", "cita"], soGrupo: true,
  executar: async (ctx) => {

    const parts = ctx.groupMeta?.participants || [];
    if (parts.length === 0)
      return ctx.reply(__rmd_wrap("🩷 Não consegui obter os membros do grupo."));

    // Menções: preserva o JID original (incluindo @lid) — em grupos LID-mode
    // o WhatsApp só renderiza a menção se o JID na lista for o mesmo formato
    // armazenado no participants. Forçar @s.whatsapp.net quebra a renderização.
    const mentions = parts
      .map(p => (typeof p === "string" ? p : (p?.id || resolverJidParticipante(p))))
      .filter(j => j && typeof j === "string" && j.includes("@"));

    // Helper: reaproveita as menções da msg citada (para textos com @lid embutido)
    const mencoesCitadas = (rsm) => {
      const ci = rsm?.extendedTextMessage?.contextInfo;
      const arr = Array.isArray(ci?.mentionedJid) ? ci.mentionedJid : [];
      for (const j of arr) if (j && !mentions.includes(j)) mentions.push(j);
    };

    // Texto digitado junto ao comando: !cita Bom dia a todos
    const textoCmd = (ctx.args || []).join(" ").trim();

    // ── Modo 1: texto digitado sem reply ──
    if (textoCmd && !ctx.temCitacao) {
      await ctx.conn.sendMessage(ctx.jid, { text: textoCmd, mentions });
      return;
    }

    // ── Sem reply e sem texto: exibe ajuda ──
    if (!ctx.temCitacao) {
      return ctx.reply(__rmd_wrap(
        `╭── 💬 *CITAR* ┣━━━━━━━━━━━━━━╮\n` +
        `├› Marca todos sem @ visível.\n` +
        `┣━━━━━━━━━━━━━━\n` +
        `├› *Como usar:*\n` +
        `├›  • ${ctx.prefixo}citar _texto_ — cita o texto\n` +
        `├›  • Responda qualquer msg e use ${ctx.prefixo}citar\n` +
        `├›    (texto, foto, vídeo, áudio...)\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    // ── Modo 2: reply — reaproveitamento direto via URL+mediaKey (sem download) ──
    const rsm = ctx.quotedMsg;

    const pink   = rsm?.imageMessage    || null;
    const blue   = rsm?.videoMessage    || null;
    const purple = rsm?.documentMessage || null;
    const yellow = rsm?.documentWithCaptionMessage?.message?.documentMessage || null;
    const aud_d  = rsm?.audioMessage    || null;
    const figu_d = rsm?.stickerMessage  || null;
    const red    = (!pink && !blue && !purple && !yellow && !aud_d && !figu_d)
      ? (rsm?.conversation || null)
      : null;
    const green  = rsm?.extendedTextMessage?.text || null;

    // Texto extra digitado junto ao reply (sobrescreve a legenda original)
    const q = textoCmd;

    let DFC = null;

    try {
      if (aud_d) {
        // Áudio (PTT ou música): baixa o conteúdo completo e reenvia
        // como mídia nova. Reupload por URL+mediaKey corrompia o áudio.
        const buf = await _baixarBuffer(aud_d, "audio");
        const mime = aud_d.mimetype || "audio/ogg; codecs=opus";
        DFC = {
          audio:    buf,
          mimetype: mime,
          ptt:      aud_d.ptt === true,           // preserva PTT original
          seconds:  aud_d.seconds || undefined,
          waveform: aud_d.waveform || undefined,
          mentions,
        };

      } else if (pink) {
        const buf = await _baixarBuffer(pink, "image");
        DFC = {
          image:    buf,
          caption:  q || pink.caption || undefined,
          mimetype: pink.mimetype || "image/jpeg",
          mentions,
        };

      } else if (blue) {
        const buf = await _baixarBuffer(blue, "video");
        DFC = {
          video:      buf,
          caption:    q || blue.caption || undefined,
          mimetype:   blue.mimetype || "video/mp4",
          gifPlayback: blue.gifPlayback === true,
          mentions,
        };

      } else if (figu_d) {
        const buf = await _baixarBuffer(figu_d, "sticker");
        DFC = {
          sticker:  buf,
          mimetype: figu_d.mimetype || "image/webp",
          isAnimated: figu_d.isAnimated === true,
          mentions,
        };

      } else if (yellow) {
        const buf = await _baixarBuffer(yellow, "document");
        DFC = {
          document: buf,
          caption:  q || yellow.caption || undefined,
          mimetype: yellow.mimetype || "application/octet-stream",
          fileName: yellow.fileName || "arquivo",
          mentions,
        };

      } else if (purple) {
        const buf = await _baixarBuffer(purple, "document");
        DFC = {
          document: buf,
          mimetype: purple.mimetype || "application/octet-stream",
          fileName: purple.fileName || "arquivo",
          mentions,
        };

      } else if (red) {
        DFC = { text: q || red, mentions };

      } else if (green) {
        if (!q) mencoesCitadas(rsm);
        DFC = { text: q || green, mentions };
      }
    } catch (errBaixa) {
      console.error("[citar] falha ao baixar mídia citada:", errBaixa);
      return ctx.reply(__rmd_wrap(
        "🩷 Não consegui baixar a mídia citada (pode ter expirado). Reenvia e tenta de novo."
      ));
    }

    if (!DFC) {
      return ctx.reply(__rmd_wrap(
        "🩷 Marque uma imagem, vídeo, áudio, figurinha ou escreva algo."
      ));
    }

    // Texto vazio em modo texto → avisa
    if (DFC.text !== undefined && DFC.text.trim().length === 0) {
      return ctx.reply(__rmd_wrap(
        "🩷 Marque uma imagem, vídeo, áudio ou escreva algo para o bot retornar a mesma mensagem marcando todos os membros do grupo."
      ));
    }

    try {
      await ctx.conn.sendMessage(ctx.jid, DFC, { quoted: ctx.msg });
    } catch (err) {
      console.error("[citar] erro ao enviar:", err);
      await ctx.reply(__rmd_wrap("🩷 Erro ao citar. Tenta de novo."));
    }
  },
};
