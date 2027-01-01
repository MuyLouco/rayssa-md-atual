// ════════════════════════════════════════════════════════
//   RPG — services/groupService.js
//   F2.010 §6: cada grupo possui RPG ativo/desativado e config própria.
// ════════════════════════════════════════════════════════

import { loadData, saveData } from "./persistenceService.js";
import { db } from "../../banco/db.js";

const RPG_ENABLED_KEY = "raycity_enabled";
const getCfg = db.prepare("SELECT value FROM group_config WHERE group_jid=? AND key=?");
const setCfg = db.prepare(`
  INSERT INTO group_config(group_jid,key,value) VALUES(?,?,?)
  ON CONFLICT(group_jid,key) DO UPDATE SET value=excluded.value
`);

function defaultGroupConfig() {
  const now = Date.now();
  return {
    enabled: false,
    prefix: "!",
    createdAt: now,
    updatedAt: now,
    dailyResetHour: 0,
    allowBlackMarket: false,
    allowRobbery: true,
    allowPrison: false,
  };
}

/** Retorna o grupo (criando estrutura vazia se necessário, sem persistir ainda). */
async function getOrCreateGroup(groupId) {
  const data = await loadData();
  if (!data.groups[groupId]) {
    data.groups[groupId] = {
      config: defaultGroupConfig(),
      players: {},
      logs: [],
      metadata: { version: 1, createdAt: Date.now() },
    };
  }
  return data.groups[groupId];
}

async function isRpgEnabled(groupId) {
  const row = getCfg.get(groupId, RPG_ENABLED_KEY);
  // Opt-in: grupos sem configuração (e valores inválidos) começam desligados.
  return ["1", "true", "on"].includes(String(row?.value ?? "").trim().toLowerCase());
}

// Reseta somente o opt-in na entrada real da própria conta; não cria perfil/jogadores.
function disableRpgOnJoin(groupId) {
  if (String(groupId||'').endsWith('@g.us')) setCfg.run(groupId, RPG_ENABLED_KEY, '0');
}

async function setRpgEnabled(groupId, enabled) {
  const group = await getOrCreateGroup(groupId);
  group.config.enabled = !!enabled;
  group.config.updatedAt = Date.now();
  setCfg.run(groupId, RPG_ENABLED_KEY, enabled ? "1" : "0");
  await saveData({ critical: true });
  return group;
}

async function updateGroupConfig(groupId, patch) {
  const group = await getOrCreateGroup(groupId);
  Object.assign(group.config, patch, { updatedAt: Date.now() });
  await saveData({ critical: true });
  return group;
}

export { getOrCreateGroup, isRpgEnabled, setRpgEnabled, disableRpgOnJoin, updateGroupConfig, defaultGroupConfig };
