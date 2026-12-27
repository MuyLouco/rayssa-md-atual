import { db } from "../banco/db.js";



db.exec(`
  CREATE TABLE IF NOT EXISTS afk (
    number     TEXT PRIMARY KEY,
    motivo     TEXT,
    started_at INTEGER NOT NULL,
    auto_until INTEGER DEFAULT NULL
  );
`);

// tabela de configuração de autoafk por inatividade
db.exec(`
  CREATE TABLE IF NOT EXISTS autoafk_config (
    number       TEXT PRIMARY KEY,
    timeout_ms   INTEGER NOT NULL,
    last_seen    INTEGER NOT NULL
  );
`);

// Migração silenciosa
try { db.exec(`ALTER TABLE afk ADD COLUMN auto_until INTEGER DEFAULT NULL`); } catch (_) {}

const S = {
  set:    db.prepare(`INSERT OR REPLACE INTO afk(number,motivo,started_at,auto_until) VALUES(?,?,?,?)`),
  get:    db.prepare(`SELECT * FROM afk WHERE number=?`),
  del:    db.prepare(`DELETE FROM afk WHERE number=?`),
  getAll: db.prepare(`SELECT * FROM afk`),
};

const A = {
  set:      db.prepare(`INSERT OR REPLACE INTO autoafk_config(number,timeout_ms,last_seen) VALUES(?,?,?)`),
  get:      db.prepare(`SELECT * FROM autoafk_config WHERE number=?`),
  del:      db.prepare(`DELETE FROM autoafk_config WHERE number=?`),
  getAll:   db.prepare(`SELECT * FROM autoafk_config`),
  setLast:  db.prepare(`UPDATE autoafk_config SET last_seen=? WHERE number=?`),
};

function setAfk(num, motivo, autoUntil = null) {
  S.set.run(num, motivo || "", Date.now(), autoUntil);
}
function getAfk(num) { return S.get.get(num) || null; }
function rmAfk(num)  { S.del.run(num); }

// autoafk por inatividade
function setAutoAfkConfig(num, timeoutMs)   { A.set.run(num, timeoutMs, Date.now()); }
function getAutoAfkConfig(num)              { return A.get.get(num) || null; }
function rmAutoAfkConfig(num)               { A.del.run(num); }
function updateLastSeen(num)                { A.setLast.run(Date.now(), num); }
function getAllAutoAfkConfigs()              { return A.getAll.all(); }

export { setAfk, getAfk, rmAfk, setAutoAfkConfig, getAutoAfkConfig, rmAutoAfkConfig, updateLastSeen, getAllAutoAfkConfigs };
