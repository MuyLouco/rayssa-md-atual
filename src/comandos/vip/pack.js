import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { downloadContentFromMessage } from "../../lib/baileys.js";
import { consumirImagens } from "../../sistemas/album_buffer.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/vip/pack.js
//   v6 — sticker pack nativo (💎 EXCLUSIVO VIP)
//
//   API correta (documentação oficial v1.0.5):
//     sock.sendMessage(jid, {
//       cover:    buffer | { url } | { stream },
//       stickers: [{ data: buffer, emojis: ['😂'] }],
//       name:        'Nome',
//       publisher:   'Autor',
//       description: 'Desc'
//     })
//
//   ⚠️  Requer @systemzero/baileys >= 1.0.5
//       npm i @systemzero/baileys@latest no servidor
//
//   Uso:  !pack <nome> | <autor> | <descrição opcional>
//   ou:   !pack <nome> <autor>
//
//   CORREÇÃO v6: buffer consumido ANTES da imagem direta para
//   evitar duplicatas que causavam perda de 1 figura.
// ════════════════════════════════════════════════════════





const MAX_STICKERS = 30;
const MIN_STICKERS = 3;

let sharp;
try { sharp = require("sharp"); } catch { sharp = null; }

async function paraWebp(buffer) {
  if (!sharp) throw new Error("sharp não está instalado no servidor.");
  return sharp(buffer, { animated: false, failOn: "none" })
    .rotate()
    .resize(512, 512, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .webp({ quality: 80, effort: 4 })
    .toBuffer();
}

function ehWebpValido(buf) {
  return Buffer.isBuffer(buf)
    && buf.length >= 16
    && buf.slice(0, 4).toString("ascii") === "RIFF"
    && buf.slice(8, 12).toString("ascii") === "WEBP";
}

function parsearArgs(textoArgs) {
  const t = (textoArgs || "").trim();
  if (!t) return { nome: "", autor: "", desc: "" };
  if (t.includes("|")) {
    const [nome = "", autor = "", ...resto] = t.split("|").map(s => s.trim());
    return { nome, autor, desc: resto.join(" | ").trim() };
  }
  const partes = t.split(/\s+/);
  return { nome: partes[0] || "", autor: partes[1] || "", desc: partes.slice(2).join(" ").trim() };
}

function _unwrap(message) {
  let m = message || {};
  for (let i = 0; i < 8; i++) {
    const next =
      m?.ephemeralMessage?.message ||
      m?.viewOnceMessageV2?.message ||
      m?.viewOnceMessage?.message ||
      m?.viewOnceMessageV2Extension?.message ||
      m?.documentWithCaptionMessage?.message ||
      null;
    if (!next || next === m) break;
    m = next;
  }
  return m;
}

function _extrairImagemDireta(message) {
  const m = _unwrap(message);
  if (!m) return null;
  if (m.imageMessage) return { msgObj: m.imageMessage, downloadTipo: "image" };
  const doc = m.documentMessage;
  if (doc && (doc.mimetype || "").startsWith("image/")) return { msgObj: doc, downloadTipo: "document" };
  return null;
}

async function _baixarBuffer(msgObj, downloadTipo) {
  if (downloadTipo === "url" && msgObj?.__rayssaUrl) {
    const res = await fetch(msgObj.__rayssaUrl, {
      headers: {
        "user-agent": "Mozilla/5.0",
        accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
      },
    });
    if (!res.ok) throw new Error(`download HTTP ${res.status}`);
    return Buffer.from(await res.arrayBuffer());
  }
  const stream = await downloadContentFromMessage(msgObj, downloadTipo);
  const chunks = [];
  for await (const c of stream) chunks.push(c);
  return Buffer.concat(chunks);
}

function _assinatura(msgObj) {
  if (msgObj?.fileSha256) {
    try { return Buffer.from(msgObj.fileSha256).toString("hex"); } catch {}
  }
  return msgObj?.__rayssaUrl || msgObj?.directPath || msgObj?.url || ("rand_" + Math.random().toString(36).slice(2));
}

export default {
  nome: "pack",
  aliases: ["stickerpack", "figpack"],
  soGrupo: false,

  executar: async (ctx) => {
    const { conn, msg, jid, autorNome, autorJid, quotedId, args, texto, prefixo, quotedMsg, temCitacao } = ctx;

    const textoArgs = (args && args.length)
      ? args.join(" ")
      : (texto || "").replace(/^\S+\s*/, "");

    const { nome, autor, desc } = parsearArgs(textoArgs);

    if (!nome) {
      return ctx.reply(__rmd_wrap(
        `╭━━━ 📦 *STICKER PACK* 💎\n` +
        `├› Envie um *álbum de imagens* e em seguida:\n` +
        `├› ${prefixo}pack <nome> <autor> [descrição]\n` +
        `├›\n` +
        `├› Ex: ${prefixo}pack MeuPack ${autorNome || "Rayssa"} pack fofo\n` +
        `├› Também aceita separador "|":\n` +
        `├› ${prefixo}pack Nome do Pack | Autor | Descrição\n` +
        `│\n` +
        `├› Outros packs:\n` +
        `├› • ${prefixo}pack2 <tema> — buscar packs prontos\n` +
        `├› • ${prefixo}pack3 — pack aleatório de 70/60 figs\n` +
        `╰› 🩷 Rayssa MD`
      ));
    }

    if (!sharp) {
      return ctx.reply(__rmd_wrap(
        `🩷 O *sharp* não está instalado no servidor.\n` +
        `Instale com: \`npm i sharp\` e tente de novo.`
      ));
    }

    // ── 1) Coleta de imagens ─────────────────────────────
    // CORREÇÃO v6: consumir o buffer PRIMEIRO para evitar duplicatas.
    // Quando o usuário envia um álbum de N fotos e a última foto tem
    // legenda "!pack nome autor", essa foto vai para o buffer E seria
    // detectada como "direta". Ao processar o buffer antes e usar um
    // Set de assinaturas para deduplicar, a direta é descartada se já
    // estiver no buffer — preservando todas as N fotos.
    const idAutor    = autorJid || msg?.key?.participant || msg?.participant || jid;
    const bufferadas = consumirImagens(jid, idAutor, quotedId);

    const vistos = new Set();
    const finais = [];

    // Primeiro: adicionar todas as fotos do buffer (prioridade)
    for (const it of bufferadas) {
      const sig = _assinatura(it.msgObj);
      if (vistos.has(sig)) continue;
      vistos.add(sig);
      finais.push({ msgObj: it.msgObj, downloadTipo: it.downloadTipo });
      if (finais.length >= MAX_STICKERS) break;
    }

    // Depois: tentar adicionar imagem direta da mensagem (se não duplicata)
    if (finais.length < MAX_STICKERS) {
      const direta = _extrairImagemDireta(msg?.message || {});
      if (direta) {
        const sig = _assinatura(direta.msgObj);
        if (!vistos.has(sig)) {
          vistos.add(sig);
          finais.push(direta);
        }
      }
    }

    // Depois: tentar adicionar imagem citada (se não duplicata)
    if (finais.length < MAX_STICKERS && temCitacao && quotedMsg) {
      const cit = _extrairImagemDireta(quotedMsg);
      if (cit) {
        const sig = _assinatura(cit.msgObj);
        if (!vistos.has(sig)) {
          vistos.add(sig);
          finais.push(cit);
        }
      }
    }

    if (!finais.length) {
      return ctx.reply(__rmd_wrap(
        `╭━━━ 📦 *STICKER PACK*\n` +
        `├› Nenhuma imagem encontrada.\n` +
        `├› Envie um *álbum de imagens* e logo em seguida\n` +
        `├› mande ${prefixo}pack <nome> <autor>.\n` +
        `╰› 🩷 Rayssa MD`
      ));
    }

    if (finais.length < MIN_STICKERS) {
      return ctx.reply(__rmd_wrap(
        `🩷 Um sticker pack precisa de pelo menos *${MIN_STICKERS} figurinhas*. ` +
        `Você enviou ${finais.length}. Mande mais imagens (em álbum) e tente de novo.`
      ));
    }

    try {
      await ctx.react("⏳");

      const publisher = autor || autorNome || "Rayssa MD";
      const buffers   = [];
      const erros     = [];

      // ── 2) Baixa e converte cada imagem para WebP 512x512 ─
      for (let i = 0; i < finais.length; i++) {
        const it = finais[i];
        try {
          const raw = await _baixarBuffer(it.msgObj, it.downloadTipo);
          if (!raw?.length) { erros.push(`img ${i + 1}: buffer vazio`); continue; }

          const webp = await paraWebp(raw);

          if (!ehWebpValido(webp)) { erros.push(`img ${i + 1}: webp inválido`); continue; }
          if (webp.length > 1024 * 1024) { erros.push(`img ${i + 1}: >1MB`); continue; }

          buffers.push(webp);
          console.log(`[pack] img ${i + 1}/${finais.length} ok — ${webp.length} bytes`);
        } catch (e) {
          erros.push(`img ${i + 1}: ${(e?.message || e).toString().slice(0, 80)}`);
          console.error(`[pack] img ${i + 1} falhou:`, e?.message || e);
        }
      }

      if (buffers.length < MIN_STICKERS) {
        await ctx.react("❌");
        return ctx.reply(__rmd_wrap(
          `🩷 Só consegui converter ${buffers.length} figurinha(s) de ${finais.length}. ` +
          `Tente com imagens em melhor qualidade.`
        ));
      }

      // ── 3) Envia o pack nativo (API @systemzero/baileys v1.0.5) ──
      await conn.sendMessage(jid, {
        cover:    buffers[0],
        stickers: buffers.map(buf => ({ data: buf, emojis: ["🩷"] })),
        name:        nome,
        publisher,
        description: desc || "",
      }, { quoted: msg });

      await ctx.react("✅");

      const linhas = [
        `╭━━━ 📦 *PACK ENVIADO!* 🩷`,
        `├› 🗂 Pack: *${nome}*`,
        `├› 👤 Autor: *${publisher}*`,
        desc ? `├› 📄 Desc: ${desc}` : null,
        `├› 🖼 Figurinhas: ${buffers.length}`,
        erros.length > 0 ? `├› ⚠️ Não convertidas: ${erros.length}` : null,
        `╰› 🩷 Rayssa MD`,
      ].filter(Boolean).join("\n");

      ctx.reply(__rmd_wrap(linhas)).catch(() => {});

    } catch (e) {
      await ctx.react("❌");
      const detalhe = (e?.message || e || "").toString().slice(0, 200);
      console.error("[pack] erro:", detalhe, e?.stack || "");
      ctx.reply(__rmd_wrap(
        `╭━━━ 🩷 *RAY MD*\n` +
        `├› 🩷 Não consegui enviar o pack.\n` +
        `├› Detalhe: ${detalhe}\n` +
        `╰›`
      )).catch(() => {});
    }
  },
};
