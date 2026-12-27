// RAY CITY — trava persistente do Diário.
// Independente do cache/JSON do RPG: reiniciar/trocar SRC nunca libera o prêmio novamente.

import { db } from "../../banco/db.js";
import { currentDayKey } from "./playerService.js";

db.exec(`
  CREATE TABLE IF NOT EXISTS rpg_daily_claims (
    group_jid TEXT NOT NULL,
    user_jid  TEXT NOT NULL,
    day_key   TEXT NOT NULL,
    claimed_at INTEGER NOT NULL,
    PRIMARY KEY (group_jid, user_jid, day_key)
  );
  CREATE INDEX IF NOT EXISTS idx_rpg_daily_claims_day
    ON rpg_daily_claims(day_key);
`);

const insertClaim = db.prepare(`
  INSERT OR IGNORE INTO rpg_daily_claims(group_jid,user_jid,day_key,claimed_at)
  VALUES(?,?,?,?)
`);
const hasClaim = db.prepare(`
  SELECT 1 FROM rpg_daily_claims WHERE group_jid=? AND user_jid=? AND day_key=?
`);
const deleteClaim = db.prepare(`
  DELETE FROM rpg_daily_claims WHERE group_jid=? AND user_jid=? AND day_key=?
`);

function todayKey() {
  return currentDayKey(new Date());
}

function hasDailyClaim(groupId,userId,day=todayKey()) {
  return Boolean(hasClaim.get(groupId,userId,day));
}

// Reserva atômica: duas mensagens simultâneas não conseguem premiar duas vezes.
function reserveDailyClaim(groupId,userId,day=todayKey()) {
  const info=insertClaim.run(groupId,userId,day,Date.now());
  return info.changes > 0;
}

function releaseDailyClaim(groupId,userId,day=todayKey()) {
  deleteClaim.run(groupId,userId,day);
}

// Sincroniza instalações antigas: se o metadata mostra prêmio recebido hoje,
// cria a trava no ledger sem entregar prêmio novamente.
function syncLegacyDailyClaim(groupId,userId,player,day=todayKey()) {
  if (hasDailyClaim(groupId,userId,day)) return true;
  const lastAt=Number(player?.metadata?.lastDailyBonusAt||0);
  const lastDay=String(player?.metadata?.lastDailyBonus||"");
  const receivedTodayByTime = lastAt > 0 && currentDayKey(new Date(lastAt)) === day;
  const receivedTodayByKey = lastDay === day;
  if (receivedTodayByTime || receivedTodayByKey) {
    insertClaim.run(groupId,userId,day,lastAt||Date.now());
    return true;
  }
  return false;
}

export {
  todayKey, hasDailyClaim, reserveDailyClaim, releaseDailyClaim, syncLegacyDailyClaim
};
