import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { downloadContentFromMessage } from "../../lib/baileys.js";


// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/admin/rvisu.js                   \\
//   Revela mídia de visualização única (foto/vídeo/áudio).  \\
//   Apenas admins do grupo ou dono do bot.                  \\
// ════════════════════════════════════════════════════════ \\



const TAMANHO_MAX = 25 * 1024 * 1024; // 25 MB — guarda contra OOM

// Procura recursivamente o conteúdo "view once" e retorna { tipo, msg }.
function localizarViewOnce(quotedMsg) {
  if (!quotedMsg || typeof quotedMsg !== "object") return null;

  // Wrappers conhecidos
  const wrappers = [
    quotedMsg.viewOnceMessage?.message,
    quotedMsg.viewOnceMessageV2?.message,
    quotedMsg.viewOnceMessageV2Extension?.message,
    quotedMsg.ephemeralMessage?.message,
    quotedMsg,
  ].filter(Boolean);

  for (const cont of wrappers) {
    if (cont.imageMessage) return { tipo: "image", chave: "imageMessage", msg: cont.imageMessage };
    if (cont.videoMessage) return { tipo: "video", chave: "videoMessage", msg: cont.videoMessage };
    if (cont.audioMessage) return { tipo: "audio", chave: "audioMessage", msg: cont.audioMessage };
  }
  return null;
}

function rotuloTipo(t) {
  return t === "image" ? "Foto" : t === "video" ? "Vídeo" : "Áudio";
}

export default {
  nome: "rvisu",
  aliases: ["revelarvisu", "vervisu", "rvvisu", "vvisu"],
  soGrupo: false,
  executar: async (ctx) => {
    const { conn, jid, msg, temCitacao, quotedMsg } = ctx;

    if (!temCitacao) {
      return ctx.reply(__rmd_wrap(
        `╭━━〔 👁️ *RVISU* 〕━━╮\n` +
        `├› 📌 Cite uma mídia de\n` +
        `├› *visualização única* e use:\n` +
        `├› ${ctx.prefixo}rvisu\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    const alvo = localizarViewOnce(quotedMsg);
    if (!alvo) {
      return ctx.reply(__rmd_wrap("🩷 A mensagem citada não é uma mídia de *visualização única*."));
    }

    // Tamanho declarado (se houver) — corta cedo pra evitar OOM.
    const declarado = Number(alvo.msg.fileLength || 0);
    if (declarado && declarado > TAMANHO_MAX) {
      return ctx.reply(__rmd_wrap(`🩷 Mídia grande demais (${(declarado / 1024 / 1024).toFixed(1)} MB). Limite: 25 MB.`));
    }

    try {
      await ctx.react("⏳");

      const stream = await downloadContentFromMessage(alvo.msg, alvo.tipo);
      const chunks = [];
      let total = 0;
      for await (const ch of stream) {
        total += ch.length;
        if (total > TAMANHO_MAX) throw new Error("Mídia excede 25 MB.");
        chunks.push(ch);
      }
      const buffer = Buffer.concat(chunks);
      if (!buffer.length) throw new Error("Buffer vazio.");

      const caption =
        `╭━━〔 👁️ *VISUALIZAÇÃO REVELADA* 〕━━╮\n` +
        `├› 📦 Tipo: *${rotuloTipo(alvo.tipo)}*\n` +
        `├› 🔓 Mídia convertida com sucesso\n` +
        `╰┣━━━━━━━━━━━━━━╯`;

      let payload;
      if (alvo.tipo === "image") {
        payload = { image: buffer, caption };
      } else if (alvo.tipo === "video") {
        payload = { video: buffer, caption, mimetype: alvo.msg.mimetype || "video/mp4" };
      } else {
        payload = {
          audio: buffer,
          mimetype: alvo.msg.mimetype || "audio/ogg; codecs=opus",
          ptt: !!alvo.msg.ptt,
        };
      }

      await conn.sendMessage(jid, payload, { quoted: msg });
      if (alvo.tipo === "audio") {
        await ctx.reply(__rmd_wrap(caption));
      }
      await ctx.react("✅");
    } catch (e) {
      await ctx.react("❌");
      await ctx.reply(__rmd_wrap(`🩷 Não consegui revelar a mídia.\n_(${(e.message || e).toString().slice(0, 90)})_`));
    }
  },
};