import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
import axios from "axios";
import fs from "node:fs";
import crypto from "node:crypto";
import __pkg5 from "node:child_process";
const { exec } = __pkg5;
import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";

// ═══════════════════════════════════════════════════════════════════
// RAYSSA MD — PACK RANDOM
// #pack3 → tenta montar 1 pack nativo com 70 figurinhas; se não der, usa 60
// API: POST https://zone.api.br/api/v1/sticker
// ═══════════════════════════════════════════════════════════════════

import { zoneConfig } from "../../lib/zone.js";

const ZONE_API_BASE = "https://zone.api.br";
const ZONE_API_KEY = zoneConfig().key;
const QTD_PRINCIPAL = 70;
const QTD_FALLBACK = 60;

let sharp;
try { sharp = require("sharp"); } catch { sharp = null; }

function urlHttp(v) {
  return typeof v === "string" && /^https?:\/\//i.test(v) ? v : null;
}

function normalizarSticker(item) {
  if (!item) return null;
  if (typeof item === "string") return urlHttp(item) ? { url: item } : null;

  const url =
    item.original_url || item.originalUrl || item.original ||
    item.hd_url || item.hdUrl || item.hd ||
    item.media_url || item.mediaUrl ||
    item.image_url || item.imageUrl || item.image ||
    item.download_url || item.downloadUrl || item.download ||
    item.src || item.file || item.link || item.url;

  return urlHttp(url) ? { ...item, url } : null;
}

function acharArray(data) {
  const candidatos = [
    data?.stickers,
    data?.resultado?.stickers,
    data?.result?.stickers,
    data?.data?.stickers,
    data?.results,
    data?.items,
    data?.data,
  ];
  return candidatos.find(Array.isArray) || [];
}

async function buscarAleatorias(qtd = QTD_PRINCIPAL) {
  const resposta = await axios.post(
    `${ZONE_API_BASE}/api/v1/sticker`,
    { qtd },
    {
      params: { apikey: ZONE_API_KEY },
      headers: { "Content-Type": "application/json" },
      timeout: 45000,
      validateStatus: () => true,
    },
  );

  if (
    resposta.status < 200 || resposta.status >= 300 ||
    resposta.data?.status === false || resposta.data?.success === false
  ) {
    const erro = new Error(
      resposta.data?.msg || resposta.data?.message || resposta.data?.error || `HTTP ${resposta.status}`
    );
    erro.status = resposta.status;
    erro.data = resposta.data;
    throw erro;
  }

  return acharArray(resposta.data)
    .map(normalizarSticker)
    .filter(Boolean)
    .slice(0, qtd);
}

function ehWebp(buffer) {
  return Buffer.isBuffer(buffer) && buffer.length >= 12 &&
    buffer.slice(0, 4).toString("ascii") === "RIFF" &&
    buffer.slice(8, 12).toString("ascii") === "WEBP";
}

async function converterImagemParaWebp(buffer) {
  if (ehWebp(buffer)) return buffer;

  if (sharp) {
    return sharp(buffer, { failOn: "none" })
      .rotate()
      .resize(512, 512, {
        fit: "contain",
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      })
      .webp({ quality: 82 })
      .toBuffer();
  }

  const id = crypto.randomBytes(4).toString("hex");
  const tmpIn = `/tmp/rayssa_pack3_${id}.img`;
  const tmpOut = `/tmp/rayssa_pack3_${id}.webp`;
  fs.writeFileSync(tmpIn, buffer);

  await new Promise((resolve, reject) => {
    exec(
      `ffmpeg -y -i "${tmpIn}" -vf "scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000" -c:v libwebp -q:v 82 "${tmpOut}"`,
      (err) => err ? reject(err) : resolve(),
    );
  });

  const out = fs.readFileSync(tmpOut);
  try { fs.unlinkSync(tmpIn); fs.unlinkSync(tmpOut); } catch {}
  return out;
}

async function baixarBuffers(stickers) {
  const buffers = [];

  for (let i = 0; i < stickers.length; i++) {
    try {
      const res = await axios.get(stickers[i].url, {
        responseType: "arraybuffer",
        timeout: 20000,
        maxContentLength: 8 * 1024 * 1024,
      });
      const webp = await converterImagemParaWebp(Buffer.from(res.data));
      if (webp?.length) buffers.push(webp);
    } catch (e) {
      console.error(`[pack3] figurinha ${i + 1}/${stickers.length} falhou:`, e.message);
    }
  }

  return buffers;
}

async function enviarPackNativo(ctx, buffers) {
  if (!buffers.length) throw new Error("Nenhuma figurinha válida para enviar.");

  await ctx.conn.sendMessage(ctx.jid, {
    cover: buffers[0],
    stickers: buffers.map((buf) => ({ data: buf, emojis: ["🎲", "🩷"] })),
    name: "Pack 3 | Rayssa MD 🩷",
    publisher: "Rayssa MD",
    description: `${buffers.length} figurinhas aleatórias`,
  }, { quoted: ctx.msg });
}

async function completarAte60(stickers, buffers) {
  if (buffers.length >= QTD_FALLBACK) return { stickers, buffers };

  // Se downloads falharem, busca um lote extra e tenta completar 60,
  // evitando URLs repetidas.
  const extras = await buscarAleatorias(QTD_PRINCIPAL).catch(() => []);
  const usados = new Set(stickers.map((s) => s?.url).filter(Boolean));
  const novos = extras.filter((s) => s?.url && !usados.has(s.url));

  if (!novos.length) return { stickers, buffers };

  const faltam = QTD_FALLBACK - buffers.length;
  const buffersExtras = await baixarBuffers(novos.slice(0, Math.max(faltam + 10, faltam)));

  return {
    stickers: [...stickers, ...novos],
    buffers: [...buffers, ...buffersExtras],
  };
}

export default {
  nome: "pack3",
  aliases: [],
  soGrupo: false,

  executar: async (ctx) => {
    try {
      await ctx.react("🎲");

      let stickers = await buscarAleatorias(QTD_PRINCIPAL);
      if (!stickers.length) {
        await ctx.react("❌").catch(() => {});
        return ctx.reply(__rmd_wrap(
          `╭━━━ 🎲 *PACK 3*\n` +
          `├› A API não devolveu figurinhas agora.\n` +
          `├› Outros: *${ctx.prefixo || "#"}pack* e *${ctx.prefixo || "#"}pack2 <tema>*\n` +
          `╰› 🩷 Rayssa MD`
        ));
      }

      let buffers = await baixarBuffers(stickers);
      ({ stickers, buffers } = await completarAte60(stickers, buffers));

      if (buffers.length < QTD_FALLBACK) {
        throw new Error(
          `Só consegui preparar ${buffers.length} figurinhas; preciso de pelo menos ${QTD_FALLBACK}.`
        );
      }

      await ctx.react("🚀");

      let enviados = 0;
      let usouFallback = false;

      // Primeiro tenta 70. Se o WhatsApp/fork rejeitar o tamanho,
      // tenta novamente com 60, que é o fallback definido.
      if (buffers.length >= QTD_PRINCIPAL) {
        try {
          await enviarPackNativo(ctx, buffers.slice(0, QTD_PRINCIPAL));
          enviados = QTD_PRINCIPAL;
        } catch (erro70) {
          console.warn("[pack3] pack com 70 não foi aceito; tentando 60:", erro70?.message || erro70);
          usouFallback = true;
        }
      } else {
        usouFallback = true;
      }

      if (!enviados) {
        await enviarPackNativo(ctx, buffers.slice(0, QTD_FALLBACK));
        enviados = QTD_FALLBACK;
      }

      await ctx.react("✅");

      const pfx = ctx.prefixo || "#";
      return ctx.reply(__rmd_wrap(
        `╭━━━ 🎲 *PACK 3*\n` +
        `├› 📦 Pack criado com *${enviados} figurinhas aleatórias*\n` +
        (usouFallback ? `├› ℹ️ 70 não ficou disponível; usei o pack de 60.\n` : "") +
        `│\n` +
        `├› Outros packs:\n` +
        `├› • *${pfx}pack* — cria pack com suas imagens\n` +
        `├› • *${pfx}pack2 <tema>* — busca packs prontos\n` +
        `╰› 🩷 Rayssa MD`
      ));
    } catch (e) {
      console.error("[pack3]", {
        status: e?.status || e?.response?.status || null,
        data: e?.data || e?.response?.data || null,
        message: e?.message || String(e),
      });
      await ctx.react("❌").catch(() => {});
      const pfx = ctx.prefixo || "#";
      return ctx.reply(__rmd_wrap(
        `╭━━━ ❌ *PACK 3*\n` +
        `├› Não consegui montar o pack agora.\n` +
        `├› ${String(e?.message || "erro desconhecido").slice(0, 120)}\n` +
        `│\n` +
        `├› Tente também: *${pfx}pack2 <tema>*\n` +
        `╰› 🩷 Rayssa MD`
      ));
    }
  },
};
