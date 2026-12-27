import { getGroupConfig } from "../../banco/db.js";
import { extractNumber, toJid } from "../../ferramentas/utils.js";
import { enviarBotoes } from "../../ajudantes/botoes.js";
import { logger } from "../../ferramentas/logger.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — nucleo/eventos/solicitacao.js             \\
//   Aviso de solicitações de entrada no grupo.             \\
//   Ativado por: !solicitacao on   (aparece em !ativacoes) \\
// ════════════════════════════════════════════════════════ \\






// Lista as solicitações pendentes de um grupo (compat com várias versões do Baileys)
async function listarSolicitacoes(conn, jid) {
  try {
    const lista = await conn.groupRequestParticipantsList(jid);
    if (!Array.isArray(lista)) return [];
    return lista
      .map((r) => r?.jid || r?.id || r?.participant || "")
      .filter(Boolean);
  } catch (e) {
    logger.error(`[SOLICITACAO] listar: ${e?.message || e}`);
    return [];
  }
}

// Aprova/recusa uma solicitação
async function decidirSolicitacao(conn, jid, alvoJid, aceitar) {
  return conn.groupRequestParticipantsUpdate(
    jid,
    [alvoJid],
    aceitar ? "approve" : "reject",
  );
}

// Resolve o argumento do !ac / !rc → JID do alvo.
// Aceita índice da lista (1, 2, 3...) ou número completo.
async function resolverAlvo(conn, jid, arg) {
  const limpo = String(arg || "").replace(/\D/g, "");
  if (!limpo) return null;

  const pendentes = await listarSolicitacoes(conn, jid);

  // Índice curto (1..n)
  if (limpo.length <= 3) {
    const idx = parseInt(limpo, 10) - 1;
    if (idx >= 0 && idx < pendentes.length) return pendentes[idx];
  }

  // Número completo → tenta casar com a lista, senão monta o JID direto
  const achou = pendentes.find((j) => extractNumber(j) === limpo);
  if (achou) return achou;
  return toJid(limpo);
}

// Handler do evento group.join-request
async function handleGroupJoinRequest(update, conn) {
  try {
    const jid = update?.id;
    if (!jid) return;
    if (update.action && update.action !== "created") return;
    if (getGroupConfig(jid, "solicitacao", "off") !== "on") return;

    const participant = update.participant || update.author || "";
    const num = extractNumber(participant);
    if (!num) return;
    // Mantém o JID original (pode ser @lid) — usar @s.whatsapp.net forçado quebra a marcação
    const mentionJid = participant.includes("@") ? participant : toJid(num);

    await enviarBotoes(
      { conn, from: jid, jid, msg: null },
      {
        body:
          `╭── 🚪 *NOVA SOLICITAÇÃO* ┣━━━━━━━━━━━━━━╮\n` +
          `├› Pedido para entrar no grupo\n` +
          `├› feito por @${num}.\n┃\n` +
          `├› Deseja aceitar?\n` +
          `╰┣━━━━━━━━━━━━━━╯`,
        footer: "🩷 Rayssa MD",
        mentions: [mentionJid],
        botoes: [
          { text: "✅ Aceitar", id: `!ac ${num}` },
          { text: "❌ Recusar", id: `!rc ${num}` },
        ],
      },
    );
  } catch (e) {
    logger.error(`[SOLICITACAO] handler: ${e?.message || e}`);
  }
}

export { handleGroupJoinRequest, listarSolicitacoes, decidirSolicitacao, resolverAlvo };
