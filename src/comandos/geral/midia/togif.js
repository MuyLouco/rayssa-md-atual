import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { downloadContentFromMessage } from "../../../lib/baileys.js";
import __pkg3 from "node:child_process";
const { exec } = __pkg3;
import fs from "node:fs";


// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/geral/midia/togif.js            \\
//   Converte sticker animado em GIF/MP4 via ffmpeg local   \\
//   Fallback: sharp (webp → gif → mp4)                     \\
// ════════════════════════════════════════════════════════ \\





const frases = [
  "🩷 _aguarda um segundo, convertendo sua figurinha..._",
  "🎬 _transformando seu sticker em gif, já já tá pronto..._",
  "⏳ _convertendo nas sombras do servidor... um instante._",
];

export default {
  nome: "togif",
  aliases: ["stickergif", "figparagif", "gifig", "tomp4", "stovid"],
  desc: "Converte sticker animado em GIF/MP4 🩷",
  categoria: "geral",

  async executar(ctx) {
    const { conn, msg, jid, temCitacao, quotedMsg, prefixo } = ctx;

    // Aceita sticker citado ou sticker direto
    const stickerMsg =
      temCitacao
        ? quotedMsg?.stickerMessage
        : msg?.message?.stickerMessage;

    if (!stickerMsg) {
      return ctx.reply(__rmd_wrap(
        `╭── 🎞️ *STICKER → GIF* ──────╮\n` +
        `├› Cite uma figurinha animada\n` +
        `├› e use: *${prefixo}togif*\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    await ctx.react("🎬");
    await ctx.reply(__rmd_wrap(frases[Math.floor(Math.random() * frases.length)]));

    const ts = Date.now();
    const input     = `/tmp/sticker_${ts}.webp`;
    const outputMp4 = `/tmp/togif_${ts}.mp4`;
    const tmpGif    = `/tmp/togif_${ts}.gif`;

    try {
      // ── 1. Download do sticker
      const stream = await downloadContentFromMessage(stickerMsg, "sticker");
      let buffer = Buffer.from([]);
      for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk]);

      if (!buffer.length) throw new Error("Figurinha vazia, não foi possível baixar.");

      fs.writeFileSync(input, buffer);

      // ── 2. Tenta converter direto webp → mp4 via ffmpeg
      const ffmpegCmd = (inp, out) =>
        `ffmpeg -y -i "${inp}" -movflags faststart -pix_fmt yuv420p ` +
        `-vf "scale=trunc(iw/2)*2:trunc(ih/2)*2" -preset ultrafast "${out}" 2>&1`;

      const converted = await new Promise((resolve) => {
        exec(ffmpegCmd(input, outputMp4), (err) => resolve(!err));
      });

      // ── 3. Fallback: sharp webp → gif → mp4
      if (!converted || !fs.existsSync(outputMp4) || fs.statSync(outputMp4).size === 0) {
        let sharp;
        try { sharp = require("sharp"); } catch {
          throw new Error("ffmpeg falhou e sharp não está instalado. Não foi possível converter.");
        }

        const gifBuffer = await sharp(input, { animated: true }).gif().toBuffer();
        fs.writeFileSync(tmpGif, gifBuffer);

        await new Promise((resolve, reject) => {
          exec(ffmpegCmd(tmpGif, outputMp4), (err, _, stderr) => {
            if (err) return reject(new Error(stderr || err.message));
            resolve();
          });
        });
      }

      if (!fs.existsSync(outputMp4) || fs.statSync(outputMp4).size === 0) {
        throw new Error("Conversão gerou arquivo vazio. Tente outra figurinha.");
      }

      // ── 4. Envia como GIF (gifPlayback)
      const videoBuffer = fs.readFileSync(outputMp4);
      await conn.sendMessage(jid, {
        video: videoBuffer,
        gifPlayback: true,
        mimetype: "video/mp4",
      }, { quoted: msg });

      await ctx.react("✅");
    } catch (e) {
      console.error("[togif] ERRO:", e.message);
      await ctx.react("❌");
      ctx.reply(__rmd_wrap(`🩷 Erro ao converter: _${e.message}_`)).catch(() => {});
    } finally {
      // Limpa arquivos temporários
      for (const f of [input, outputMp4, tmpGif]) {
        try { if (fs.existsSync(f)) fs.unlinkSync(f); } catch {}
      }
    }
  },
};
