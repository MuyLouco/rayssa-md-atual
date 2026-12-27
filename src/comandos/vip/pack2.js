import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
import axios from "axios";
import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { enviarBottomSheet } from "../../ajudantes/botoes.js";
import { modoTexto, criarSessao, enviarMenuNumerico } from "../../ajudantes/sessao_escolha.js";
import fs from "node:fs";
import __pkg5 from "node:child_process";
const { exec } = __pkg5;
import crypto from "node:crypto";
import { _pack2Sess as _sessoes } from "../../sistemas/cmd_sess_store.js";

// ═══════════════════════════════════════════════════════════════════
// RAYSSA MD — PACK2 v3
// - #pack2 <tema>       → busca packs no Sticker.ly
// O pack aleatório fica no comando separado #pack3
//
// Zone API nova:
// POST /api/v1/stickerly/search
// POST /api/v1/stickerly/download
// ═══════════════════════════════════════════════════════════════════

import { zoneConfig } from "../../lib/zone.js";

const ZONE_API_BASE = "https://zone.api.br";
const ZONE_API_KEY = zoneConfig().key;
const PACK_MAX_FIGS = 30; // limite conservador já usado pela Rayssa

let sharp;
try { sharp = require("sharp"); } catch { sharp = null; }

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function erroZone(e) {
  return {
    status: e?.response?.status || null,
    data: e?.response?.data ?? null,
    url: e?.config?.url || null,
    code: e?.code || null,
    message: e?.message || String(e),
  };
}

async function zonePost(path, body, { timeout = 30000, retry = true } = {}) {
  let ultimoErro;
  const max = retry ? 2 : 1;

  for (let tentativa = 1; tentativa <= max; tentativa++) {
    try {
      const resposta = await axios.post(`${ZONE_API_BASE}${path}`, body, {
        params: { apikey: ZONE_API_KEY },
        headers: { "Content-Type": "application/json" },
        timeout,
        validateStatus: () => true,
      });

      if (
        resposta.status >= 200 && resposta.status < 300 &&
        resposta.data?.status !== false && resposta.data?.success !== false
      ) {
        return resposta.data;
      }

      const err = new Error(
        resposta.data?.msg || resposta.data?.message || resposta.data?.error || `HTTP ${resposta.status}`
      );
      err.response = resposta;
      throw err;
    } catch (e) {
      ultimoErro = e;
      const info = erroZone(e);
      console.error(`[pack2][zone] ${path} tentativa ${tentativa}/${max}`, {
        ...info,
        body: path.includes("search") ? { ...body } : { ...body, url: body?.url ? "[sticker.ly]" : undefined },
      });

      if (tentativa < max && (Number(info.status) >= 500 || !info.status)) {
        await sleep(900);
        continue;
      }
      break;
    }
  }

  const err = new Error(ultimoErro?.message || "Falha na Zone API.");
  err.zone = erroZone(ultimoErro);
  throw err;
}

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

function acharArrayStickers(data) {
  const candidatos = [
    data?.stickers,
    data?.resultado?.stickers,
    data?.result?.stickers,
    data?.data?.stickers,
    data?.resultado,
    data?.results,
    data?.items,
    data?.data,
  ];
  return candidatos.find(Array.isArray) || [];
}

function normalizarPacksBusca(data) {
  const arr =
    (Array.isArray(data?.resultados) && data.resultados) ||
    (Array.isArray(data?.results) && data.results) ||
    (Array.isArray(data?.data?.resultados) && data.data.resultados) ||
    [];

  return arr.map((p, i) => ({
    packId: p?.packId || p?.pack_id || p?.id || "",
    name: p?.name || p?.title || p?.nome || `Pack ${i + 1}`,
    author: p?.author || p?.creator || p?.autor || "",
    shareUrl: p?.shareUrl || p?.share_url || p?.url || p?.link || "",
  })).filter((p) => p.shareUrl || p.packId);
}

async function buscarPacksZone(query) {
  const data = await zonePost("/api/v1/stickerly/search", {
    q: query,
    qtd: 10,
  });
  return normalizarPacksBusca(data).slice(0, 10);
}

async function baixarPackZone(packInfo) {
  // O downloader novo segue o mesmo formato da rota anterior: URL compartilhada.
  // qtd vazio deixa a API retornar a lista disponível; nós limitamos localmente.
  const data = await zonePost("/api/v1/stickerly/download", {
    url: packInfo.shareUrl || `https://sticker.ly/s/${packInfo.packId}`,
    qtd: "",
  }, { timeout: 45000 });

  const stickers = acharArrayStickers(data)
    .map(normalizarSticker)
    .filter(Boolean)
    .slice(0, PACK_MAX_FIGS);

  return {
    name: data?.resultado?.name || data?.name || packInfo.name,
    author: data?.resultado?.author || data?.author || packInfo.author,
    stickers,
  };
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
  const tmpIn = `/tmp/rayssa_pack2_${id}.img`;
  const tmpOut = `/tmp/rayssa_pack2_${id}.webp`;
  fs.writeFileSync(tmpIn, buffer);

  await new Promise((resolve, reject) => {
    exec(
      `ffmpeg -y -i "${tmpIn}" -vf "scale=512:512:force_original_aspect_ratio=decrease,pad=512:512:(ow-iw)/2:(oh-ih)/2:color=0x00000000" -c:v libwebp -q:v 82 "${tmpOut}"`,
      (err) => err ? reject(err) : resolve()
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
      console.error(`[pack2] figurinha ${i + 1}/${stickers.length} falhou:`, e.message);
    }
  }

  return buffers;
}

async function enviarPackNativo(ctx, buffers, { nome, autor }) {
  if (!buffers.length) throw new Error("Nenhuma figurinha válida para enviar.");

  await ctx.conn.sendMessage(ctx.jid, {
    cover: buffers[0],
    stickers: buffers.map((buf) => ({ data: buf, emojis: ["🩷"] })),
    name: nome,
    publisher: autor,
    description: "",
  }, { quoted: ctx.msg });
}

async function enviarPackEscolhido(ctx, packInfo, termoBusca) {
  await ctx.react("⬇️");

  const pack = await baixarPackZone(packInfo);
  if (!pack.stickers.length) {
    await ctx.react("❌");
    return ctx.reply(__rmd_wrap(
      `╭━━━ 📦 *PACK2*\n` +
      `├› Encontrei o pack, mas não vieram figurinhas para baixar.\n` +
      `╰› 🩷 Rayssa MD`
    ));
  }

  const buffers = await baixarBuffers(pack.stickers);
  if (!buffers.length) throw new Error("Não consegui baixar as figurinhas desse pack.");

  const nome = `${(pack.name || termoBusca || "Pack").trim()} | Rayssa-md 🩷`;
  const autor = pack.author ? `${pack.author} • Rayssa MD` : "Rayssa MD 🩷";

  await ctx.react("🚀");
  await enviarPackNativo(ctx, buffers, { nome, autor });
  await ctx.react("✅");

  return ctx.reply(__rmd_wrap(
    `╭━━━ ✅ *PACK ENVIADO*\n` +
    `├› 📦 ${nome}\n` +
    `├› 🖼 ${buffers.length} figurinhas\n` +
    `╰› 🩷 Rayssa MD`
  ));
}

function interceptarEscolha(ctx) {
  const texto = (ctx.texto || ctx.body || "").trim();
  if (!texto.startsWith("pack2:")) return false;

  const chave = `pack2:${ctx.jid}:${ctx.autorNumber}`;
  const sessao = _sessoes.get(chave);
  if (!sessao) return false;

  const idx = Number.parseInt(texto.slice("pack2:".length), 10);
  const packInfo = sessao.resultados?.[idx];
  if (!packInfo) return false;

  clearTimeout(sessao.timer);
  _sessoes.delete(chave);

  enviarPackEscolhido(ctx, packInfo, sessao.termo).catch(async (e) => {
    console.error("[pack2] erro ao enviar pack:", erroZone(e));
    await ctx.react("❌").catch(() => {});
    await ctx.reply(__rmd_wrap(`🩷 Não consegui montar esse pack: _${e.message}_`));
  });

  return true;
}

export default {
  nome: "pack2",
  aliases: ["stickerpack2", "packsticker"],
  soGrupo: false,
  interceptarEscolha,

  executar: async (ctx) => {
    const { jid, prefixo, args, autorNumber } = ctx;
    const text = args.join(" ").trim();

    // PACK2 continua sendo somente busca de packs.
    if (!text) {
      return ctx.reply(__rmd_wrap(
        `╭━━━ 📦 *PACK2*\n` +
        `├› Pesquise um pack pelo nome.\n` +
        `├› Ex: *${prefixo}pack2 memes*\n` +
        `│\n` +
        `├› Outros packs:\n` +
        `├› • *${prefixo}pack* — cria pack com suas imagens\n` +
        `├› • *${prefixo}pack3* — pack aleatório de 70/60 figs\n` +
        `╰› 🩷 Rayssa MD`
      ));
    }

    try {
      await ctx.react("🔍");
      const encontrados = await buscarPacksZone(text);

      if (!encontrados.length) {
        await ctx.react("❌");
        return ctx.reply(__rmd_wrap(`🩷 Nenhum pack encontrado para *${text}*.`));
      }

      const resultados = encontrados.slice(0, 10);

      if (modoTexto(ctx)) {
        const opcoes = resultados.map((p, i) => ({
          label: `📦 ${(p.name || `Pack ${i + 1}`).slice(0, 40)}`,
          desc: p.author ? `👤 ${p.author}` : "Sticker.ly",
        }));

        criarSessao(ctx, {
          id: "pack2",
          opcoes,
          tempoMs: 3 * 60_000,
          callback: async (ctx2, _, idx) => {
            const packInfo = resultados[idx];
            if (!packInfo) return;
            try { await enviarPackEscolhido(ctx2, packInfo, text); }
            catch (e) {
              console.error("[pack2] escolha texto:", e?.zone || erroZone(e));
              await ctx2.react("❌").catch(() => {});
              await ctx2.reply(__rmd_wrap(`🩷 Não consegui baixar esse pack: _${e.message}_`));
            }
          },
        });

        return enviarMenuNumerico(ctx, {
          titulo: "PACK2 — Sticker.ly",
          emoji: "📦",
          header: `Encontrei *${resultados.length}* packs para *${text}*`,
          opcoes,
          tempo: 180,
        });
      }

      const chave = `pack2:${jid}:${autorNumber}`;
      const anterior = _sessoes.get(chave);
      if (anterior) clearTimeout(anterior.timer);

      const timer = setTimeout(() => _sessoes.delete(chave), 3 * 60_000);
      _sessoes.set(chave, { resultados, timer, termo: text });

      const rows = resultados.map((p, i) => ({
        title: (p.name || `Pack ${i + 1}`).slice(0, 24),
        description: (p.author ? `👤 ${p.author}` : "Sticker.ly").slice(0, 72),
        id: `pack2:${i}`,
      }));

      await enviarBottomSheet(ctx, {
        body:
          `╭━━━ 🔍 *PACK2 — Sticker.ly* 💎\n` +
          `├› *${resultados.length}* packs para *${text}*\n` +
          `├› Escolha um abaixo:\n` +
          `╰› 🩷 Rayssa MD`,
        footer: "🩷 Rayssa MD",
        listTitle: "📦 Ver packs",
        sections: [{ title: "Resultados", rows }],
      });
    } catch (e) {
      const info = e?.zone || erroZone(e);
      console.error("[pack2] erro completo", info);
      await ctx.react("❌").catch(() => {});

      const status = info?.status ? `HTTP ${info.status}` : "sem status HTTP";
      const detalhe = typeof info?.data === "string"
        ? info.data.slice(0, 160)
        : info?.data?.msg || info?.data?.message || info?.data?.error || e.message || "";

      return ctx.reply(__rmd_wrap(
        `╭━━━ ❌ *PACK2*\n` +
        `├› Não consegui buscar os packs agora.\n` +
        `├› Zone API • ${status}\n` +
        (detalhe ? `├› ${String(detalhe).slice(0, 160)}\n` : "") +
        `╰› 🩷 Rayssa MD`
      ));
    }
  },
};
