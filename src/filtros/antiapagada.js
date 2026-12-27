import { getAnti } from "../banco/db.js";
import { buscarCache, unwrap } from "../sistemas/msg_tracker.js";
import { logger } from "../ferramentas/logger.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — filtros/antiapagada.js                  \\
//   Detecta mensagens APAGADAS e reenvia no grupo.         \\
// ════════════════════════════════════════════════════════ \\





/**
 * Verifica se o anti-apagada está ativo e reenvia a mensagem.
 * Chamado pelo msg_tracker quando uma deleção é detectada.
 */
async function checkAntiapagada(conn, key, info) {
  const jid = key.remoteJid;
  if (!jid || !jid.endsWith("@g.us")) return;

  // Verifica se o sistema está ativo para este grupo
  const modo = getAnti(jid, "apagada");
  if (modo === "off") return;

  try {
    const idAlvo = info?.id || key.id;
    const cached = buscarCache(key, idAlvo);

    if (!cached || !cached.msg) {
      logger.debug(`[ANTI-APAGADA] mensagem ${idAlvo} não encontrada no cache.`);
      return;
    }

    const msgOriginal = cached.msg;
    const autor = cached.key.participant || cached.key.remoteJid || "";
    const num = autor.split("@")[0].split(":")[0];

    // Extrai texto original para mostrar no aviso
    const inner = unwrap(msgOriginal.message || {});
    const textoOriginal =
      inner?.extendedTextMessage?.text ||
      inner?.conversation ||
      inner?.imageMessage?.caption ||
      inner?.videoMessage?.caption ||
      inner?.documentMessage?.caption ||
      null;

    const aviso =
      `⚠️ *ANTI-APAGADA DETECTADO* ⚠️\n\n` +
      `👤 *Usuário:* @${num}\n` +
      `🕒 *Enviada em:* ${new Date(cached.ts).toLocaleString("pt-BR")}\n` +
      (textoOriginal ? `\n📝 *Conteúdo:*\n${textoOriginal.slice(0, 500)}` : "");

    // Envia uma única mensagem: aviso citando a mensagem original
    await conn.sendMessage(jid, {
      text: aviso,
      mentions: [autor],
    }, { quoted: msgOriginal });

    logger.info(`[ANTI-APAGADA] mensagem recuperada em ${jid} de ${num}`);
  } catch (e) {
    logger.error(`[ANTI-APAGADA] erro ao recuperar mensagem: ${e.message}`);
  }
}

export { checkAntiapagada };
