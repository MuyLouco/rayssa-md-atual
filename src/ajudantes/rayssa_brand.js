
// ════════════════════════════════════════════════════════
//   RAYSSA MD — ajudantes/rayssa_brand.js
//   Branding global: injeta o canal oficial da Rayssa
//   em todas as mensagens usando forwardedNewsletterMessageInfo
// ════════════════════════════════════════════════════════

const CANAL_URL  = "https://whatsapp.com/channel/0029VbCgMKaJf05bWO0Twd19";
const CANAL_NOME = "🩷 Rayssa MD — Canal Oficial";
const CANAL_DESC = "Acessar canal";
const CANAL_JID  = "120363426286397584@newsletter";

function externalAdReplyRayssa(extra = {}) {
  return {
    title:                 extra.title || CANAL_NOME,
    body:                  CANAL_DESC,
    sourceUrl:             CANAL_URL,
    mediaType:             1,
    renderLargerThumbnail: false,
    showAdAttribution:     true,
    thumbnailUrl:          extra.thumbnailUrl || undefined,
    newsletterJid:         CANAL_JID,
    newsletterName:        CANAL_NOME,
  };
}

// Injeta a marca da Rayssa em um payload de sendMessage
function aplicarMarca(payload) {
  if (!payload || typeof payload !== "object") return payload;

  // Não mexe em payloads de controle
  if (payload.delete || payload.react || payload.edit || payload.protocolMessage) return payload;

  // Não injeta canal em mídias (vídeo, áudio, imagem, documento)
  // para evitar canal estranho aparecendo nos vídeos do TikTok etc.
  const temMidia = payload.video || payload.audio || payload.image || payload.document || payload.sticker;
  if (temMidia) return payload;

  return payload;
}

// ── contextInfo limpo com o canal correto ┣━━━━━━━━━━━━━━
// Usado por tiktok/autottk ao enviar mídia quotada:
// sobrescreve qualquer newsletter que venha da mensagem original.
function ctxMarcaRayssa() {
  return {
    forwardingScore: 999,
    isForwarded:     true,
    forwardedNewsletterMessageInfo: {
      newsletterJid:  CANAL_JID,
      newsletterName: CANAL_NOME,
    },
  };
}

// ── limparMsgQuoted ┣━━━━━━━━━━━━━━
// Remove annotations e forwardedNewsletterMessageInfo de QUALQUER
// canal de terceiros (ex: Starfall) da mensagem original antes de
// usá-la como { quoted }. Faz varredura recursiva em todos os tipos
// de mensagem para garantir limpeza completa.
function _limparObjeto(obj) {
  if (!obj || typeof obj !== "object") return;

  // Zera annotations (onde o Starfall injeta o canal via polígono)
  if (Array.isArray(obj.annotations)) {
    obj.annotations = [];
  }

  // Remove forwardedNewsletterMessageInfo de canais alheios
  if (obj.forwardedNewsletterMessageInfo) {
    const jid = obj.forwardedNewsletterMessageInfo.newsletterJid;
    if (!jid || jid !== CANAL_JID) {
      delete obj.forwardedNewsletterMessageInfo;
    }
  }

  // Remove isForwarded/forwardingScore que vieram de terceiros
  if (!obj.forwardedNewsletterMessageInfo && obj.isForwarded) {
    delete obj.isForwarded;
    delete obj.forwardingScore;
  }

  // Recursao nos filhos
  for (const key of Object.keys(obj)) {
    if (obj[key] && typeof obj[key] === "object" && !Array.isArray(obj[key])) {
      _limparObjeto(obj[key]);
    }
  }
}

function limparMsgQuoted(msg) {
  if (!msg) return msg;
  try {
    const clone = JSON.parse(JSON.stringify(msg));
    _limparObjeto(clone);
    return clone;
  } catch {
    return msg;
  }
}

export { CANAL_URL, CANAL_NOME, CANAL_DESC, CANAL_JID, externalAdReplyRayssa, aplicarMarca, ctxMarcaRayssa, limparMsgQuoted };
