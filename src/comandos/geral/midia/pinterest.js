import axios from "axios";
import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { registrarMidiasExternas } from "../../../sistemas/album_buffer.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — Pinterest (Zone API)
//   #pinterest termo | quantidade | imagem/video
//   #pin termo | quantidade | imagem/video
//   Também aceita link direto do Pinterest.
// ════════════════════════════════════════════════════════

import { zoneConfig } from "../../../lib/zone.js";

const ZONE_BASE = "https://zone.api.br";
const ZONE_API_KEY = zoneConfig().key;

function parseEntrada(args = []) {
  const bruto = args.join(" ").trim();
  const partes = bruto.split("|").map((p) => p.trim()).filter(Boolean);
  const query = partes.shift() || "";
  let limit = 6;
  let tipo = "image";

  for (const p of partes) {
    if (/^\d+$/.test(p)) limit = Math.max(1, Math.min(10, Number(p)));
    else if (/^v[ií]deos?$/i.test(p)) tipo = "video";
    else if (/^(imagens?|imagem|fotos?|foto|image)$/i.test(p)) tipo = "image";
  }

  return { query, limit, tipo };
}

function ehLinkPinterest(valor = "") {
  return /https?:\/\/(?:www\.)?(?:pinterest\.[a-z.]+|pin\.it)\//i.test(valor);
}

function coletarArrays(data) {
  const candidatos = [
    data?.results,
    data?.resultado,
    data?.result,
    data?.data,
    data?.data?.results,
    data?.data?.resultado,
    data?.items,
    data?.medias,
    data?.media,
  ];

  return candidatos.find(Array.isArray) || [];
}

function normalizarResultados(data) {
  const arr = coletarArrays(data);

  return arr.map((item) => {
    if (typeof item === "string") {
      return { media_url: item, type: "image" };
    }

    // Sempre tenta a mídia de MAIOR qualidade antes de thumbnails/previews.
    // A Zone pode variar os nomes conforme o resultado; priorizamos originais/HD.
    const mediaUrl =
      item?.original_url || item?.original?.url || item?.original ||
      item?.hd_url || item?.hd?.url || item?.hd ||
      item?.high_resolution_url || item?.high_resolution?.url ||
      item?.images?.original?.url || item?.images?.orig?.url ||
      item?.images?.large?.url || item?.images?.max?.url ||
      item?.videos?.original?.url || item?.videos?.hd?.url || item?.videos?.url ||
      item?.media_url || item?.download_url || item?.download || item?.url ||
      item?.media || item?.src || item?.image || item?.video;

    const tipoBruto = String(
      item?.type || item?.media_type || item?.tipo ||
      (item?.video || item?.videos ? "video" : "image")
    ).toLowerCase();

    return { ...item, media_url: mediaUrl, type: tipoBruto };
  }).filter((item) => typeof item.media_url === "string" && /^https?:\/\//i.test(item.media_url));
}

function normalizarDownloader(data) {
  const urls = [];
  const push = (url, type = "image") => {
    if (typeof url === "string" && /^https?:\/\//i.test(url)) urls.push({ media_url: url, type });
  };

  // Formatos simples/comuns
  push(data?.download_url, data?.type || "video");
  push(data?.video, "video");
  push(data?.image, "image");
  push(data?.url, data?.type || "image");

  const arr = coletarArrays(data);
  for (const item of arr) {
    if (typeof item === "string") push(item);
    else {
      push(item?.media_url || item?.download_url || item?.url || item?.src || item?.media,
        item?.type || item?.media_type || (item?.video ? "video" : "image"));
    }
  }

  // Remove duplicados
  return [...new Map(urls.map((x) => [x.media_url, x])).values()];
}

async function zoneGet(path, params, tentativas = 2) {
  let ultimoErro;
  for (let i = 0; i < tentativas; i++) {
    try {
      return await axios.get(`${ZONE_BASE}${path}`, {
        params: { apikey: ZONE_API_KEY, ...params },
        timeout: 120000,
        validateStatus: (s) => s >= 200 && s < 500,
      });
    } catch (e) {
      ultimoErro = e;
      if (i + 1 < tentativas) await new Promise((r) => setTimeout(r, 1200));
    }
  }
  throw ultimoErro;
}

function erroApi(data, status) {
  return status >= 400 || data?.status === false || data?.success === false;
}

export default {
  nome: "pinterest",
  aliases: ["pin"],
  soGrupo: false,

  executar: async (ctx) => {
    const { conn, jid, msg, prefixo, args, autorJid } = ctx;
    const { query, limit, tipo } = parseEntrada(args);

    if (!query) {
      return ctx.reply(__rmd_wrap(
        `╭━━━ 📌 *PINTEREST*\n` +
        `│\n` +
        `├› 🔎 Busque imagens e vídeos direto pela Rayssa.\n` +
        `│\n` +
        `├› *${prefixo}pin messi hd*\n` +
        `├› *${prefixo}pin carros | 8 | imagem*\n` +
        `├› *${prefixo}pin futebol | 5 | vídeo*\n` +
        `├› Também aceito *link do Pinterest*.\n` +
        `│\n` +
        `╰› Máximo: *10 mídias* por busca. 🩷`
      ));
    }

    try {
      await ctx.react("🔎");

      let results = [];

      if (ehLinkPinterest(query)) {
        const res = await zoneGet("/api/v2/pinterest", { url: query });
        if (erroApi(res.data, res.status)) throw new Error(res.data?.message || res.data?.error || `HTTP ${res.status}`);
        results = normalizarDownloader(res.data).slice(0, limit);
      } else {
        const res = await zoneGet("/api/v3/pinterest", {
          q: query,
          type: tipo,
          limit,
          ia: true,
        });
        if (erroApi(res.data, res.status)) throw new Error(res.data?.message || res.data?.error || `HTTP ${res.status}`);
        results = normalizarResultados(res.data).slice(0, limit);
      }

      if (!results.length) {
        await ctx.react("❌").catch(() => {});
        return ctx.reply(__rmd_wrap(
          `╭━━━ 📌 *PINTEREST*\n` +
          `│\n` +
          `├› Nenhuma mídia encontrada para *${query}*.\n` +
          `╰› Tente outro termo. 🩷`
        ));
      }

      // Guarda as imagens no buffer do MESMO usuário que pediu a busca.
      // Assim, quando o álbum foi enviado pela própria Rayssa, #pack ainda
      // consegue reaproveitar as fotos logo em seguida.
      registrarMidiasExternas(
        jid,
        autorJid || msg?.key?.participant || msg?.participant || jid,
        results.filter((item) => !(String(item.type).includes("video") || /\.(mp4|mov|webm)(\?|$)/i.test(item.media_url)))
      );

      const albumMessage = results.map((item) => {
        const video = String(item.type).includes("video") || /\.(mp4|mov|webm)(\?|$)/i.test(item.media_url);
        return video
          ? { video: { url: item.media_url }, mimetype: "video/mp4" }
          : {
              image: { url: item.media_url },
              mimetype: "image/jpeg",
              // Alguns forks reconhecem estes hints; em builds que não reconhecem,
              // eles são simplesmente ignorados e a imagem ainda sai normalmente.
              quality: 100,
              mediaQuality: "HD",
            };
      });

      try {
        await conn.sendMessage(jid, { albumMessage }, { quoted: msg });
      } catch (albumErr) {
        // Compatibilidade com builds do Baileys que não aceitam albumMessage.
        console.warn("[pinterest] álbum indisponível; enviando mídias individualmente:", albumErr?.message || albumErr);
        for (const media of albumMessage) {
          await conn.sendMessage(jid, media, { quoted: msg });
        }
      }

      await ctx.react("✅");
    } catch (e) {
      const detalhe = e?.response?.data || e?.message || e;
      console.error("[pinterest-zone]", detalhe);
      await ctx.react("❌").catch(() => {});
      return ctx.reply(__rmd_wrap(
        `╭━━━ 📌 *PINTEREST*\n` +
        `│\n` +
        `├› A busca falhou na API agora.\n` +
        `├› Tente novamente em alguns instantes.\n` +
        `╰› Se continuar, confira a Zone API. 🩷`
      ));
    }
  },
};
