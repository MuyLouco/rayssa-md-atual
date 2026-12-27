// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — ajudantes/canal_context.js                  \\
//   Injeta o contextInfo do canal (forwardedNewsletterMessageInfo) \\
//   em TODO envio do bot — chamado uma vez por socket em     \\
//   criarEnvio(conn) (ajudantes/envio.js).                   \\
// ════════════════════════════════════════════════════════ \\

export const CANAL_JID  = "120363426286397584@newsletter";
export const CANAL_NOME = "🩷 Rayssa MD";

export const CANAL_CONTEXT = {
  forwardingScore: 999,
  isForwarded: true,
  forwardedNewsletterMessageInfo: {
    newsletterJid:  CANAL_JID,
    newsletterName: CANAL_NOME,
    serverMessageId: -1,
  },
};

// Chaves de "conteúdo" onde o WhatsApp aceita contextInfo diretamente.
// (Se o content usa um invólucro tipo interactiveMessage/templateMessage,
//  ainda funciona porque o contextInfo raiz é aceito na maioria dos tipos.)
const CHAVES_MIDIA = new Set([
  "text","conversation","extendedTextMessage",
  "image","video","audio","document","sticker","ptt",
  "location","liveLocation","contacts","contactsArray","product",
  "interactiveMessage","templateMessage","buttonsMessage","listMessage",
  "poll","pollCreation","reactionMessage",
]);

function jaTemNewsletter(ci) {
  return !!(ci && ci.forwardedNewsletterMessageInfo &&
            ci.forwardedNewsletterMessageInfo.newsletterJid);
}

function textoDoContent(content) {
  return String(
    content?.text ||
    content?.caption ||
    content?.conversation ||
    content?.extendedTextMessage?.text ||
    ""
  );
}

function ehMensagemRpg(content) {
  const texto = textoDoContent(content).toLowerCase();
  if (!texto) return false;
  return [
    "ray city",
    "rpg",
    "rankrpg",
    "trabalho",
    "emprego",
    "diário",
    "diario",
    "explorar",
    "pesca",
    "mineração",
    "mineracao",
    "lenha",
    "mochila",
    "inventário",
    "inventario",
    "missões",
    "missoes",
    "resgatar",
    "saldo",
    "banco",
    "pix",
  ].some((marca) => texto.includes(marca));
}

/**
 * Aplica contextInfo do canal ao objeto `content` do sendMessage.
 * - Não sobrescreve contextInfo já configurado com newsletter.
 * - Ignora envios de controle (delete, pin, protocol, edit, reaction puros).
 */
export function aplicarCanalContext(content) {
  if (!content || typeof content !== "object") return content;

  // Envios de controle não devem receber contextInfo do canal
  if (content.delete || content.pin || content.protocolMessage ||
      content.edit   || content.revoke) {
    return content;
  }

  // Mensagens do RPG/RAY CITY ficam limpas, sem assinatura de canal.
  if (ehMensagemRpg(content)) return content;

  // Se já veio com contextInfo apontando pro canal, respeita
  if (jaTemNewsletter(content.contextInfo)) return content;

  // Mescla mantendo o que já existia
  const contextInfo = {
    ...(content.contextInfo || {}),
    ...CANAL_CONTEXT,
  };
  return { ...content, contextInfo };
}

const _patched = new WeakSet();

/**
 * Faz monkey-patch de conn.sendMessage para injetar o contextInfo do canal
 * automaticamente em todos os envios (chamado 1x por socket).
 */
export function patchConnCanal(conn) {
  if (!conn || _patched.has(conn)) return conn;
  const original = conn.sendMessage?.bind(conn);
  if (typeof original !== "function") return conn;

  conn.sendMessage = async function (jid, content, options) {
    try { content = aplicarCanalContext(content); } catch {}
    return original(jid, content, options);
  };
  _patched.add(conn);
  return conn;
}

export default patchConnCanal;
