import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import __pkg3 from "node:child_process";
const { spawn } = __pkg3;
import { aplicarMetadados, isAnimatedWebP } from "./sticker_exif.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — ajudantes/sticker_converter.js            \\
//   Conversor central de figurinhas: imagem/vídeo/GIF → WebP\\
//   - limite real pelo arquivo final: até 2MB              \\
//   - animação preservada em GIF/vídeo                     \\
//   - sem bordas pretas                                    \\
//   - PIPELINE RÁPIDO: tenta acertar na 1ª passagem        \\
// ════════════════════════════════════════════════════════ \\








let sharp;
try { sharp = require("sharp"); } catch { sharp = null; }

let ffmpegStatic;
try { ffmpegStatic = require("ffmpeg-static"); } catch { ffmpegStatic = null; }

const LIMITE_FIG_BYTES = 2 * 1024 * 1024;
const MAX_INPUT_BYTES = 80 * 1024 * 1024;
// Vídeos de figurinha do WhatsApp não podem passar de ~6s; cortamos cedo pra
// não desperdiçar segundos de encode em material que seria descartado.
const DURACAO_MAX_FIG = 6;

function ffmpegBin() {
  return ffmpegStatic || process.env.FFMPEG_PATH || "ffmpeg";
}

function tmpFile(ext) {
  const id = `${Date.now()}_${process.pid}_${Math.random().toString(36).slice(2)}`;
  return path.join(os.tmpdir(), `rayssa_fig_${id}${ext}`);
}

function limpar(...files) {
  for (const f of files) {
    try { if (f && fs.existsSync(f)) fs.unlinkSync(f); } catch {}
  }
}

function extensaoEntrada(buffer, tipo = "video", mimetype = "") {
  const head = buffer.slice(0, 16).toString("ascii");
  if (head.startsWith("GIF")) return ".gif";
  if (mimetype.includes("webp")) return ".webp";
  if (mimetype.includes("png")) return ".png";
  if (mimetype.includes("jpeg") || mimetype.includes("jpg")) return ".jpg";
  if (mimetype.includes("mp4")) return ".mp4";
  if (mimetype.includes("webm")) return ".webm";
  return tipo === "image" ? ".img" : ".mp4";
}

function executarFfmpeg(args) {
  return new Promise((resolve, reject) => {
    // -hide_banner / -loglevel error reduzem ruído e overhead de stderr
    const ff = spawn(ffmpegBin(), ["-hide_banner", "-loglevel", "error", ...args]);
    let stderr = "";
    ff.stderr.on("data", (d) => { stderr += d.toString(); });
    ff.on("error", reject);
    ff.on("close", (code) => {
      if (code !== 0) return reject(new Error(`ffmpeg ${code}: ${stderr.slice(-700)}`));
      resolve();
    });
  });
}

function validarEntrada(buffer) {
  if (!Buffer.isBuffer(buffer) || !buffer.length) throw new Error("Mídia vazia.");
  if (buffer.length > MAX_INPUT_BYTES) {
    throw new Error("Mídia muito pesada para baixar/processar com segurança.");
  }
}

async function imagemParaWebp(buffer, opts = {}) {
  validarEntrada(buffer);

  // 1ª tentativa: qualidade alta. Imagem 512x512 em quality 80 quase sempre
  // já cabe muito abaixo de 2MB, então normalmente saímos no 1º loop.
  const qualidades = [80, 60, 45];
  let ultimo = null;

  for (const quality of qualidades) {
    let webpRaw;
    if (sharp) {
      webpRaw = await sharp(buffer, { animated: false, failOn: "none" })
        .rotate()
        .resize(512, 512, { fit: "fill" })
        .webp({ quality, effort: 4 })
        .toBuffer();
    } else {
      webpRaw = await imagemParaWebpFfmpeg(buffer, quality, opts.mimetype || "");
    }

    const webp = aplicarMetadados(webpRaw, opts);
    ultimo = webp;
    if (webp.length <= LIMITE_FIG_BYTES) return webp;
  }

  const mb = (ultimo.length / 1024 / 1024).toFixed(2);
  throw new Error(`Figurinha ficou com ${mb}MB. Limite: 2MB.`);
}

async function imagemParaWebpFfmpeg(buffer, quality, mimetype = "") {
  const inFile = tmpFile(extensaoEntrada(buffer, "image", mimetype));
  const outFile = tmpFile(".webp");
  try {
    fs.writeFileSync(inFile, buffer);
    await executarFfmpeg([
      "-y", "-i", inFile,
      "-vf", "scale=512:512:flags=lanczos,format=rgba",
      "-frames:v", "1",
      "-c:v", "libwebp",
      "-lossless", "0",
      "-q:v", String(quality),
      "-compression_level", "4",
      "-f", "webp",
      outFile,
    ]);
    return fs.readFileSync(outFile);
  } finally {
    limpar(inFile, outFile);
  }
}

async function converterVideoTentativa(inFile, outFile, tentativa) {
  // scale=512:512 preenche sem crop nem borda preta (pode haver leve distorção
  // em vídeos muito verticais/horizontais, mas a cena inteira fica visível).
  const filtro = `scale=512:512:flags=lanczos,fps=${tentativa.fps},format=rgba`;
  const args = ["-y", "-t", String(tentativa.tempo), "-i", inFile,
    "-vf", filtro,
    "-c:v", "libwebp_anim",
    "-lossless", "0",
    "-q:v", String(tentativa.qualidade),
    "-compression_level", "4",
    "-loop", "0",
    "-an",
    "-vsync", "0",
    "-threads", "0",
    "-f", "webp",
    outFile,
  ];
  await executarFfmpeg(args);
}

async function videoParaWebp(buffer, opts = {}) {
  validarEntrada(buffer);

  const mimetype = opts.mimetype || "";
  const inFile = tmpFile(extensaoEntrada(buffer, "video", mimetype));
  let ultimo = null;
  fs.writeFileSync(inFile, buffer);

  const duracaoOriginal = Number(opts.duracao || opts.seconds || 0) || 0;
  const tempoBase = duracaoOriginal > 0
    ? Math.min(duracaoOriginal, DURACAO_MAX_FIG)
    : DURACAO_MAX_FIG;

  // Pipeline enxuto: 1ª tentativa já é conservadora o suficiente pra caber em
  // 2MB na esmagadora maioria dos vídeos curtos. Fallbacks só pioram qualidade
  // se mesmo assim estourar.
  const tentativas = [
    { fps: 14, qualidade: 55, tempo: tempoBase },
    { fps: 10, qualidade: 42, tempo: tempoBase },
    { fps: 8,  qualidade: 30, tempo: Math.min(tempoBase, 4) },
  ];

  try {
    let ultimoErro = null;
    for (const tentativa of tentativas) {
      const outFile = tmpFile(".webp");
      try {
        await converterVideoTentativa(inFile, outFile, tentativa);
        const webp = fs.readFileSync(outFile);
        ultimo = webp;
        limpar(outFile);
        if (!webp.length) throw new Error("Conversão gerou arquivo vazio.");
        if (webp.length <= LIMITE_FIG_BYTES) return webp;
      } catch (e) {
        ultimoErro = e;
        limpar(outFile);
      }
    }

    if (ultimo?.length) {
      const mb = (ultimo.length / 1024 / 1024).toFixed(2);
      throw new Error(`Figurinha ficou com ${mb}MB. Limite: 2MB.`);
    }
    throw ultimoErro || new Error("Não foi possível converter a mídia.");
  } finally {
    limpar(inFile);
  }
}

async function midiaParaStickerWebp(buffer, tipo, opts = {}) {
  if (tipo === "image") {
    const webp = await imagemParaWebp(buffer, opts);
    return { buffer: webp, animado: false, bytes: webp.length };
  }

  const webp = await videoParaWebp(buffer, opts);
  return { buffer: webp, animado: isAnimatedWebP(webp), bytes: webp.length };
}

export { LIMITE_FIG_BYTES, midiaParaStickerWebp, imagemParaWebp, videoParaWebp };
