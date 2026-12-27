import { getGroupConfig } from "../banco/db.js";
import { buscarCache, unwrap } from "../sistemas/msg_tracker.js";
import { logger } from "../ferramentas/logger.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — filtros/antiedit.js                      \\
//   Detecta mensagens EDITADAS e mostra antes + depois.    \\
// ════════════════════════════════════════════════════════ \\





// ─── Dedup simples: evita disparar duas vezes para o mesmo edit ──
const _editeSeen = new Map();
const EDIT_TTL = 30_000;
function jaDisparou(jid, idAlvo) {
  const k = `${jid}:${idAlvo}`;
  const now = Date.now();
  const last = _editeSeen.get(k);
  if (last && now - last < EDIT_TTL) return true;
  _editeSeen.set(k, now);
  // Limpa entradas antigas ocasionalmente
  if (_editeSeen.size > 500) {
    for (const [kk, ts] of _editeSeen) if (now - ts > EDIT_TTL) _editeSeen.delete(kk);
  }
  return false;
}

/**
 * Extrai texto de qualquer tipo de mensagem.
 */
function extrairTexto(message) {
  if (!message) return null;
  const inner = unwrap(message || {});
  return (
    inner?.extendedTextMessage?.text ||
    inner?.conversation ||
    inner?.imageMessage?.caption ||
    inner?.videoMessage?.caption ||
    inner?.documentMessage?.caption ||
    null
  );
}

/**
 * Verifica se o anti-edit está ativo e reenvia a mensagem original
 * junto com o conteúdo novo (antes x depois) em mensagem única.
 *
 * @param {object} conn      — socket do Baileys
 * @param {object} key       — key da mensagem editada (remoteJid = grupo, participant = autor)
 * @param {string} idAlvo    — ID da mensagem original (antes da edição)
 * @param {object} [msgNova] — objeto msg com o conteúdo editado (opcional)
 */
async function checkAntiEdit(conn, key, idAlvo, msgNova) {
  const jid = key?.remoteJid;
  if (!jid || !jid.endsWith("@g.us")) return;

  // Verifica se está ativo neste grupo
  const modo = getGroupConfig(jid, "antiedit", "off");
  if (modo !== "on") return;

  // Evita disparar duas vezes para o mesmo edit (bot.js + tracker podem chamar)
  if (jaDisparou(jid, idAlvo)) return;

  try {
    const cached = buscarCache(key, idAlvo);

    // ── Resolve o autor ┣━━━━━━━━━━━━━━
    // Prioridade: cached.autor (já resolvido do LID no momento do cache)
    // → key.participant → key.remoteJid
    let autorJid = "";
    let num = "";

    if (cached?.autor) {
      num = cached.autor;
      autorJid = cached.autor.includes("@") ? cached.autor : `${cached.autor}@s.whatsapp.net`;
    } else {
      const bruto = key?.participant || key?.remoteJid || "";
      autorJid = bruto;
      num = bruto.split("@")[0].split(":")[0];
    }

    // ── Texto antes (do cache) ┣━━━━━━━━━━━━━━
    const msgOriginal = cached?.msg || null;
    const textoAntes = msgOriginal ? extrairTexto(msgOriginal.message) : null;

    // ── Texto depois (da msgNova passada pelo bot.js ou tracker) ──
    let textoDepois = null;
    if (msgNova) {
      const novoConteudo =
        msgNova?.message?.editedMessage?.message?.protocolMessage?.editedMessage ||
        msgNova?.message?.editedMessage?.message ||
        msgNova?.message ||
        null;
      textoDepois = extrairTexto(novoConteudo);
    }

    // Se não tem nem antes nem depois, nada a mostrar
    if (!textoAntes && !textoDepois && !msgOriginal) {
      logger.debug(`[ANTI-EDIT] sem conteúdo para exibir — id=${idAlvo}`);
      return;
    }

    // ── Monta aviso ┣━━━━━━━━━━━━━━
    const partes = [
      `✏️ *ANTI-EDIT* ✏️`,
      ``,
      `👤 *Usuário:* @${num}`,
      `🕒 *Enviada em:* ${cached ? new Date(cached.ts).toLocaleString("pt-BR") : "desconhecido"}`,
    ];

    if (textoAntes) {
      partes.push(``, `📝 *Antes:*`, textoAntes.slice(0, 500));
    }

    if (textoDepois) {
      partes.push(``, `✏️ *Depois:*`, textoDepois.slice(0, 500));
    }

    if (!textoAntes && !textoDepois) {
      partes.push(``, `_(mídia ou mensagem sem texto)_`);
    }

    // Envia a mensagem, citando o original se disponível
    await conn.sendMessage(jid, {
      text: partes.join("\n"),
      mentions: autorJid ? [autorJid] : [],
    }, msgOriginal ? { quoted: msgOriginal } : undefined);

    logger.info(`[ANTI-EDIT] mensagem recuperada em ${jid} de ${num}`);
  } catch (e) {
    logger.error(`[ANTI-EDIT] erro ao recuperar mensagem: ${e.message}`);
  }
}

export { checkAntiEdit };
