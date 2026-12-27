// ════════════════════════════════════════════════════════
//   RAYSSA MD — nucleo/conexao/eventos.js
//   Ponto ÚNICO de registro de listeners do socket.
//   Antes os listeners eram registrados espalhados dentro da
//   função de conexão; em cada reconexão sobrava listener
//   antigo vivo (mensagem processada duas vezes).
// ════════════════════════════════════════════════════════

import { logger } from "../../ferramentas/logger.js";
import { handleMessage } from "../bot.js";
import { handleGroupParticipantsUpdate } from "../eventos/grupo.js";
import { handleGroupJoinRequest } from "../eventos/solicitacao.js";
import { handleCall, handleCallVoip, registrarCallWS } from "../eventos/chamada.js";
import { wireBaileysInvalidation } from "../../ajudantes/group_meta_cache.js";
import { wireMsgTrackerEvents } from "../../sistemas/msg_tracker.js";
import { badMacHandler } from "../../lib/baileys.js";

/** Executa um handler sem deixar erro derrubar o socket. */
function seguro(tag, fn) {
  return async (...args) => {
    try {
      await fn(...args);
    } catch (err) {
      logger.error(`[${tag}] ${err?.message || err}`);
    }
  };
}

/**
 * Registra todos os listeners de negócio do socket.
 * Chamado uma única vez por socket criado.
 */
function registrarEventos(conn) {
  if (conn.__rayssaEventosRegistrados) return conn;
  conn.__rayssaEventosRegistrados = true;

  // Cache de metadados de grupo + rastreio de apagadas/editadas
  wireBaileysInvalidation(conn.ev);
  wireMsgTrackerEvents(conn.ev, conn);

  conn.ev.on("messages.upsert", seguro("MSG", (upsert) => handleMessage(upsert, conn)));

  conn.ev.on(
    "group-participants.update",
    seguro("GRUPO", (update) => handleGroupParticipantsUpdate(update, conn)),
  );

  conn.ev.on(
    "group.join-request",
    seguro("SOLICITACAO", (update) => handleGroupJoinRequest(update, conn)),
  );

  conn.ev.on("call", seguro("CALL", (calls) => handleCall(calls, conn)));

  // Evento nativo do SystemZero: confirma estados internos da call (accept,
  // reconnecting, ended etc.). Mantém o listener legado "call" acima.
  conn.ev.on("call.voip", seguro("CALL-VOIP", (event) => handleCallVoip(event, conn)));

  // Sessões Signal quebradas ("Bad MAC"): trata sem derrubar a conexão.
  if (badMacHandler?.isBadMacError) {
    conn.ev.on("messages.decrypt-failed", (info) => {
      try {
        if (badMacHandler.isBadMacError(info?.error)) {
          badMacHandler.handleError(info.error, "decrypt-failed");
          logger.warn("[BADMAC] Erro de decriptação tratado sem reiniciar a sessão.");
        }
      } catch { /* silencioso */ }
    });
  }

  return conn;
}

/** Eventos que só fazem sentido depois de a conexão abrir. */
function registrarEventosPosAbertura(conn) {
  if (conn.__rayssaPosAbertura) return;
  conn.__rayssaPosAbertura = true;
  registrarCallWS(conn);
}

export { registrarEventos, registrarEventosPosAbertura };
