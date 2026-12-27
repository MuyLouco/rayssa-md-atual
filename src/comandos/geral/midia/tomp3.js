import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { downloadContentFromMessage } from "../../../lib/baileys.js";
import __pkg3 from "node:child_process";
const { exec } = __pkg3;
import fs from "node:fs";
import crypto from "node:crypto";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/geral/midia/tomp3.js               \\
//   Converte um vídeo ou áudio (citado ou enviado) em MP3   \\
//   usando ffmpeg local.                                    \\
// ════════════════════════════════════════════════════════ \\

export default {
  nome: "tomp3",
  aliases: ["paraaudio", "video2mp3", "mp3"],
  desc: "Converte um vídeo ou áudio em MP3 🎧",
  categoria: "geral",

  async executar(ctx) {
    const { conn, msg, jid, temCitacao, quotedMsg, prefixo } = ctx;

    // Aceita mídia citada ou enviada junto com o comando
    const alvoMsg = temCitacao ? quotedMsg : msg?.message;
    const videoMsg = alvoMsg?.videoMessage || alvoMsg?.ptvMessage;
    const audioMsg = alvoMsg?.audioMessage || alvoMsg?.pttMessage;
    const tipo = videoMsg ? "video" : audioMsg ? "audio" : null;

    if (!tipo) {
      return ctx.reply(__rmd_wrap(
        `🩷 Responda (ou envie) um *vídeo ou áudio* com *${prefixo}tomp3* para converter em MP3.`
      ));
    }

    await ctx.react("⏳");

    const ts = Date.now();
    const randomName = crypto.randomBytes(6).toString("hex");
    const inputPath  = `/tmp/tomp3_${ts}_${randomName}.tmp`;
    const outputPath = `/tmp/tomp3_${ts}_${randomName}.mp3`;

    try {
      const stream = await downloadContentFromMessage(videoMsg || audioMsg, tipo);
      let buffer = Buffer.from([]);
      for await (const chunk of stream) buffer = Buffer.concat([buffer, chunk]);

      if (!buffer.length) throw new Error("Mídia vazia, não foi possível baixar.");

      fs.writeFileSync(inputPath, buffer);

      await new Promise((resolve, reject) => {
        exec(
          `ffmpeg -y -i "${inputPath}" -vn -ar 44100 -ac 2 -b:a 192k "${outputPath}"`,
          (err, _stdout, stderr) => {
            if (err) return reject(new Error(stderr || err.message));
            resolve();
          }
        );
      });

      if (!fs.existsSync(outputPath) || fs.statSync(outputPath).size === 0) {
        throw new Error("A conversão gerou um arquivo vazio.");
      }

      const audioBuffer = fs.readFileSync(outputPath);
      await conn.sendMessage(jid, {
        audio: audioBuffer,
        mimetype: "audio/mpeg",
        ptt: false,
      }, { quoted: msg });

      await ctx.react("✅");
    } catch (e) {
      console.error("[tomp3] ERRO:", e.message);
      await ctx.react("❌");
      await ctx.reply(__rmd_wrap(`🩷 Erro ao converter: _${e.message}_`)).catch(() => {});
    } finally {
      for (const f of [inputPath, outputPath]) {
        try { if (fs.existsSync(f)) fs.unlinkSync(f); } catch {}
      }
    }
  },
};
