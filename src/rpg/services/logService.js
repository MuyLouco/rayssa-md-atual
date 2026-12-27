// ════════════════════════════════════════════════════════
//   RPG — services/logService.js
//   F2.010 §40-44: logs técnicos NUNCA são enviados ao grupo.
//   Servem apenas para auditoria/administração (!logsrpg, futuro).
// ════════════════════════════════════════════════════════

import { limitsConfig } from "../config/limits.config.js";
import { getOrCreateGroup } from "./groupService.js";

/** Registra um evento financeiro no log interno do grupo (sem await — best effort). */
function logFinance({ groupId, playerId, type, amount, walletBefore, walletAfter, status, extra }) {
  if (!groupId) return;
  getOrCreateGroup(groupId).then((group) => {
    group.logs.unshift({
      at: Date.now(),
      kind: "finance",
      playerId,
      type,
      amount,
      walletBefore,
      walletAfter,
      status,
      extra: extra || null,
    });
    if (group.logs.length > limitsConfig.maxLogsPerGroup) {
      group.logs.length = limitsConfig.maxLogsPerGroup;
    }
  }).catch(() => {});
}

/** Registra um evento genérico (atividade, crime, compra) no log interno. */
function logEvent({ groupId, playerId, kind, data }) {
  if (!groupId) return;
  getOrCreateGroup(groupId).then((group) => {
    group.logs.unshift({ at: Date.now(), kind, playerId, ...data });
    if (group.logs.length > limitsConfig.maxLogsPerGroup) {
      group.logs.length = limitsConfig.maxLogsPerGroup;
    }
  }).catch(() => {});
}

export { logFinance, logEvent };
