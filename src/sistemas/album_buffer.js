
// ════════════════════════════════════════════════════════
//   RAYSSA MD — sistemas/album_buffer.js
//   Buffer de imagens (álbum) por (chat:autor).
//   Coleta as imagens enviadas recentemente para !pack.
// ════════════════════════════════════════════════════════

const TTL = 5 * 60_000;       // 5 min — dá tempo de marcar/responder o álbum e usar #pack
const MAX_POR_USUARIO = 30;   // teto de imagens por usuário/chat
const MAX_BUCKETS = 500;

const _buf = new Map(); // key -> { itens: [{msgObj, downloadTipo, ts, msg}], ts }

function _gc() {
  const now = Date.now();
  for (const [k, v] of _buf) {
    if (now - v.ts > TTL) _buf.delete(k);
  }
  if (_buf.size > MAX_BUCKETS) {
    const sob = [..._buf.entries()].sort((a, b) => a[1].ts - b[1].ts);
    for (const [k] of sob.slice(0, _buf.size - MAX_BUCKETS)) _buf.delete(k);
  }
}

function _normalizarAutor(autor) {
  return String(autor || "").replace(/:\d+(?=@)/, "").trim();
}

function _numeroAutor(autor) {
  return _normalizarAutor(autor).replace(/\D/g, "");
}

function _chave(jid, autor) {
  return `${jid || ""}:${_normalizarAutor(autor)}`;
}

// Extrai um imageMessage da mensagem crua (com unwrap básico).
function _extrairImagem(message) {
  if (!message || typeof message !== "object") return null;
  let m = message;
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
  if (m?.imageMessage) {
    return { msgObj: m.imageMessage, downloadTipo: "image" };
  }
  if (m?.documentMessage && (m.documentMessage.mimetype || "").startsWith("image/")) {
    return { msgObj: m.documentMessage, downloadTipo: "document" };
  }
  return null;
}

/**
 * Registra a mensagem se ela contiver imagem. Chamada do handler.
 * @param {object} msg — mensagem crua do Baileys (com .key e .message)
 */
function registrarMensagem(msg) {
  try {
    if (!msg?.key || !msg?.message) return;
    if (msg.key.fromMe) return;
    const jid = msg.key.remoteJid;
    if (!jid) return;

    const autor = msg.key.participant || msg.participant || jid;
    const extr = _extrairImagem(msg.message);
    if (!extr) return;

    const k = _chave(jid, autor);
    let bucket = _buf.get(k);
    if (!bucket) {
      bucket = { itens: [], ts: Date.now() };
      _buf.set(k, bucket);
    } else if (Date.now() - bucket.ts > TTL) {
      // janela expirou — reinicia
      bucket.itens = [];
    }

    bucket.itens.push({
      msgObj: extr.msgObj,
      downloadTipo: extr.downloadTipo,
      msg,
      ts: Date.now(),
    });
    bucket.ts = Date.now();
    if (bucket.itens.length > MAX_POR_USUARIO) {
      bucket.itens.splice(0, bucket.itens.length - MAX_POR_USUARIO);
    }
    _gc();
  } catch {}
}

/**
 * Retorna (e limpa) as imagens recentes daquele autor naquele chat.
 */
function consumirImagens(jid, autor, quotedId = null) {
  const now = Date.now();
  const k = _chave(jid, autor);
  let bucketKey = k;
  let bucket = _buf.get(k);

  // Quando o usuário responde/marca UMA foto do álbum, usa o stanzaId
  // citado para reencontrar o bucket completo daquele álbum. Isso também
  // resolve diferenças LID <-> número entre a foto e o comando.
  if ((!bucket || !bucket.itens?.length) && quotedId) {
    for (const [bk, bv] of _buf) {
      if (!bk.startsWith(`${jid}:`)) continue;
      if (bv?.itens?.some((it) => it?.msg?.key?.id === quotedId)) {
        bucketKey = bk; bucket = bv; break;
      }
    }
  }

  // Fallback por número real do autor (LID/PN podem trocar no Baileys).
  if (!bucket || !bucket.itens?.length) {
    const alvoNum = _numeroAutor(autor);
    if (alvoNum) {
      for (const [bk, bv] of _buf) {
        if (!bk.startsWith(`${jid}:`)) continue;
        const autorBucket = bk.slice(String(jid).length + 1);
        if (_numeroAutor(autorBucket) === alvoNum) {
          bucketKey = bk; bucket = bv; break;
        }
      }
    }
  }

  if (!bucket) return [];
  const itens = bucket.itens.filter((it) => now - it.ts <= TTL);
  _buf.delete(bucketKey);
  return itens;
}


/**
 * Registra mídias externas (ex.: resultados do Pinterest enviados pelo próprio bot)
 * no bucket do usuário que fez o comando, para que #pack consiga reutilizá-las.
 */
function registrarMidiasExternas(jid, autor, midias = []) {
  try {
    if (!jid || !autor || !Array.isArray(midias) || !midias.length) return;
    const k = _chave(jid, autor);
    let bucket = _buf.get(k);
    if (!bucket || Date.now() - bucket.ts > TTL) {
      bucket = { itens: [], ts: Date.now() };
      _buf.set(k, bucket);
    }

    for (const media of midias) {
      const url = typeof media === 'string' ? media : media?.url || media?.media_url;
      const tipo = String(typeof media === 'object' ? (media?.type || media?.tipo || '') : '').toLowerCase();
      if (!url || !/^https?:\/\//i.test(url)) continue;
      if (tipo.includes('video') || /\.(mp4|mov|webm)(\?|$)/i.test(url)) continue;

      bucket.itens.push({
        msgObj: { __rayssaUrl: url },
        downloadTipo: 'url',
        msg: null,
        ts: Date.now(),
      });
    }

    bucket.ts = Date.now();
    if (bucket.itens.length > MAX_POR_USUARIO) {
      bucket.itens.splice(0, bucket.itens.length - MAX_POR_USUARIO);
    }
    _gc();
  } catch {}
}

/** Apenas espia, sem consumir. */
function olharImagens(jid, autor) {
  const k = _chave(jid, autor);
  const bucket = _buf.get(k);
  if (!bucket) return [];
  const now = Date.now();
  return bucket.itens.filter((it) => now - it.ts <= TTL);
}

export { registrarMensagem, registrarMidiasExternas, consumirImagens, olharImagens };
