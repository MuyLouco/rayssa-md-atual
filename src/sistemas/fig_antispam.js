import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
import { wrapReply as __rmd_wrap } from "../nucleo/ui_visual.js";
import { downloadContentFromMessage } from "../lib/baileys.js";
import { midiaParaStickerWebp } from "../ajudantes/sticker_converter.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — sistemas/fig_antispam.js                   \\
//   Antispam pra criação de figurinha.                     \\
//   • Nunca envia na 1ª foto — sempre espera N segundos.   \\
//   • Se mais fotos chegarem, estende o timer (debounce).  \\
//   • No fim: <3 fotos → figs individuais.                 \\
//              ≥3 fotos → sticker pack único.              \\
//   Só se aplica a IMAGENS. Vídeo/GIF cai direto no fluxo  \\
//   normal (fallback via callbackImediato).                \\
// ════════════════════════════════════════════════════════ \\

const JANELA_MS   = 5_000;      // 5s de espera após a última foto
const MIN_PACK    = 3;          // ≥3 fotos vira pack
const MAX_ITENS   = 30;

let sharp;
try { sharp = require("sharp"); } catch { sharp = null; }

const _buckets = new Map(); // key -> bucket

function _key(jid, autor) { return `${jid}:${autor}`; }

async function _paraWebpPack(buffer) {
  if (!sharp) throw new Error("sharp indisponível.");
  return sharp(buffer, { animated: false, failOn: "none" })
    .rotate()
    .resize(512, 512, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .webp({ quality: 80, effort: 4 })
    .toBuffer();
}

async function _baixar(msgObj, downloadTipo) {
  const stream = await downloadContentFromMessage(msgObj, downloadTipo);
  const chunks = [];
  for await (const c of stream) chunks.push(c);
  return Buffer.concat(chunks);
}

async function _flush(key) {
  const b = _buckets.get(key);
  if (!b) return;
  _buckets.delete(key);
  const { conn, jid, autorNome, itens } = b;

  try {
    if (itens.length >= MIN_PACK && sharp) {
      // ── PACK ─────────────────────────────────────────
      const buffers = [];
      for (const it of itens.slice(0, MAX_ITENS)) {
        try {
          const raw = await _baixar(it.msgObj, it.downloadTipo);
          if (!raw?.length) continue;
          const webp = await _paraWebpPack(raw);
          if (webp?.length && webp.length <= 1024 * 1024) buffers.push(webp);
        } catch {}
      }
      if (buffers.length < MIN_PACK) {
        // caiu abaixo do mínimo após conversão — manda individualmente
        for (const buf of buffers) {
          try {
            await conn.sendMessage(jid, { sticker: buf, mimetype: "image/webp", isAnimated: false });
          } catch {}
        }
        return;
      }
      await conn.sendMessage(jid, {
        cover:    buffers[0],
        stickers: buffers.map(buf => ({ data: buf, emojis: ["🩷"] })),
        name:        "🩷 Rayssa MD",
        publisher:   autorNome || "Rayssa MD",
        description: `Pack automático — ${buffers.length} figurinhas`,
      }, { quoted: itens[0].msg });
      return;
    }

    // ── FIGS INDIVIDUAIS ──────────────────────────────
    for (const it of itens) {
      try {
        const raw = await _baixar(it.msgObj, it.downloadTipo);
        if (!raw?.length) continue;
        const r = await midiaParaStickerWebp(raw, "image", {
          pack:   "🩷 Rayssa MD",
          author: autorNome || "Rayssa MD",
          emojis: ["🩷"],
          mimetype: it.msgObj?.mimetype || "",
        });
        await conn.sendMessage(jid, {
          sticker: r.buffer, mimetype: "image/webp", isAnimated: r.animado,
        }, { quoted: it.msg });
      } catch {}
    }
  } catch (e) {
    try {
      await conn.sendMessage(jid, {
        text: __rmd_wrap(`🩷 Erro ao processar as figurinhas. ${(e?.message || e).toString().slice(0, 120)}`),
      });
    } catch {}
  }
}

/**
 * Registra a criação de figurinha (apenas imagens). Retorna true se
 * ficou em fila (o chamador não deve mandar a figurinha imediatamente).
 * Retorna false se o chamador deve seguir o fluxo normal (ex.: vídeo).
 */
function agendarFigAntispam({ ctx, midia }) {
  if (!midia || midia.tipo !== "image") return false;

  const jid   = ctx.jid;
  const autor = ctx.autorNumber || ctx.autorJid || jid;
  const key   = _key(jid, autor);

  let b = _buckets.get(key);
  if (!b) {
    b = {
      conn:       ctx.conn,
      jid,
      autorNome:  ctx.autorNome,
      itens:      [],
      timer:      null,
      avisou:     false,
    };
    _buckets.set(key, b);
  }

  b.itens.push({
    msgObj:       midia.msgObj,
    downloadTipo: midia.downloadTipo,
    msg:          ctx.msg,
  });
  if (b.itens.length > MAX_ITENS) b.itens.splice(0, b.itens.length - MAX_ITENS);

  // Reagenda (debounce) — extende a janela sempre que chega foto nova.
  if (b.timer) clearTimeout(b.timer);
  b.timer = setTimeout(() => _flush(key), JANELA_MS);

  // Aviso 1x por lote — sem flood.
  if (!b.avisou) {
    b.avisou = true;
    ctx.react?.("⏳").catch(() => {});
  }

  return true;
}

export { agendarFigAntispam };
