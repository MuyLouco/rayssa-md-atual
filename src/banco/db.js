import { fileURLToPath } from "node:url";
import { dirname as __pathDirname } from "node:path";
const __filename = fileURLToPath(import.meta.url);
const __dirname = __pathDirname(__filename);
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { logger } from "../ferramentas/logger.js";
import { USING_EXTERNAL_DATA_ROOT, dataDir, legacyProjectPath } from "../config/dataPaths.js";

// ════════════════════════════════════════════════════════ \\
//              RAYSSA MD — database/db.js                \\
//   Banco SQLite com todas as tabelas do sistema           \\
//   WAL mode + Prepared Statements para máx. performance   \\
// ════════════════════════════════════════════════════════ \\






const DATA_DIR = dataDir("dados");
const DB_PATH  = path.join(DATA_DIR, "bot.db");
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (USING_EXTERNAL_DATA_ROOT && !fs.existsSync(DB_PATH)) {
  const antigo = legacyProjectPath("dados", "bot.db");
  if (fs.existsSync(antigo)) fs.copyFileSync(antigo, DB_PATH);
}

const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.pragma("synchronous = NORMAL");
db.pragma("cache_size = -16000");   // 16MB cache
db.pragma("temp_store = MEMORY");   // temp tables em RAM (mais rápido)
db.pragma("mmap_size = 134217728"); // 128MB mmap
db.pragma("foreign_keys = ON");
db.pragma("wal_autocheckpoint = 1000"); // checkpoint a cada 1000 páginas
db.pragma("busy_timeout = 5000");     // espera até 5s antes de erro de lock
db.pragma("page_size = 4096");         // tamanho de página otimizado
db.pragma("locking_mode = NORMAL");    // modo de lock padrão (compatível com múltiplos processos)

logger.info(`Banco de dados inicializado em: ${DB_PATH}`);

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY, phone TEXT NOT NULL, name TEXT, created_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS messages_log (
    id INTEGER PRIMARY KEY AUTOINCREMENT, user_id TEXT NOT NULL,
    content TEXT, direction TEXT NOT NULL, timestamp INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS donos (number TEXT PRIMARY KEY);
  CREATE TABLE IF NOT EXISTS admins_bot (number TEXT PRIMARY KEY);
  CREATE TABLE IF NOT EXISTS banned (
    number TEXT PRIMARY KEY, motivo TEXT, banned_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS premium (
    number TEXT PRIMARY KEY, expires INTEGER NOT NULL, added_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS warns (
    id INTEGER PRIMARY KEY AUTOINCREMENT, number TEXT NOT NULL,
    group_jid TEXT NOT NULL, motivo TEXT, warned_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS flood (number TEXT NOT NULL, timestamp INTEGER NOT NULL);
  CREATE TABLE IF NOT EXISTS config (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS group_config (
    group_jid TEXT NOT NULL, key TEXT NOT NULL, value TEXT NOT NULL,
    PRIMARY KEY (group_jid, key)
  );
  CREATE TABLE IF NOT EXISTS antilink (group_jid TEXT PRIMARY KEY);
  CREATE TABLE IF NOT EXISTS bv (group_jid TEXT PRIMARY KEY, mensagem TEXT);
  CREATE TABLE IF NOT EXISTS despedida (group_jid TEXT PRIMARY KEY, mensagem TEXT);
  CREATE TABLE IF NOT EXISTS enquetes (
    id INTEGER PRIMARY KEY AUTOINCREMENT, group_jid TEXT NOT NULL, pergunta TEXT NOT NULL,
    opcoes TEXT NOT NULL, criado_por TEXT NOT NULL, criado_at INTEGER NOT NULL, ativo INTEGER NOT NULL DEFAULT 1
  );
  CREATE TABLE IF NOT EXISTS enquete_votos (
    enquete_id INTEGER NOT NULL, number TEXT NOT NULL, opcao INTEGER NOT NULL,
    PRIMARY KEY (enquete_id, number)
  );
  CREATE TABLE IF NOT EXISTS notas (
    id INTEGER PRIMARY KEY AUTOINCREMENT, group_jid TEXT NOT NULL, titulo TEXT NOT NULL,
    conteudo TEXT NOT NULL, criado_por TEXT NOT NULL, criado_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS muted (
    group_jid TEXT NOT NULL, number TEXT NOT NULL, muted_at INTEGER NOT NULL,
    PRIMARY KEY (group_jid, number)
  );
  CREATE TABLE IF NOT EXISTS activity (
    group_jid TEXT NOT NULL, number TEXT NOT NULL, type TEXT NOT NULL, total INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (group_jid, number, type)
  );
  CREATE TABLE IF NOT EXISTS palavroes (
    group_jid TEXT NOT NULL, palavra TEXT NOT NULL,
    PRIMARY KEY (group_jid, palavra)
  );
  CREATE TABLE IF NOT EXISTS lista_negra (
    group_jid TEXT NOT NULL, number TEXT NOT NULL,
    PRIMARY KEY (group_jid, number)
  );
  CREATE TABLE IF NOT EXISTS bv2 (
    group_jid TEXT PRIMARY KEY, mensagem TEXT, imagem_url TEXT
  );
  CREATE TABLE IF NOT EXISTS ia_memoria (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    chat_jid  TEXT    NOT NULL,
    ts        INTEGER NOT NULL,
    role      TEXT    NOT NULL,
    nome      TEXT,
    num       TEXT,
    texto     TEXT    NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_iamem_chat ON ia_memoria(chat_jid, ts);
  CREATE INDEX IF NOT EXISTS idx_iamem_ts   ON ia_memoria(ts);
  CREATE INDEX IF NOT EXISTS idx_act_grp ON activity(group_jid);
  CREATE INDEX IF NOT EXISTS idx_msg_user  ON messages_log(user_id);
  CREATE INDEX IF NOT EXISTS idx_msg_ts    ON messages_log(timestamp);
  CREATE INDEX IF NOT EXISTS idx_warns_num ON warns(number);
  CREATE INDEX IF NOT EXISTS idx_warns_grp ON warns(group_jid);
  CREATE INDEX IF NOT EXISTS idx_flood_num ON flood(number);
  CREATE INDEX IF NOT EXISTS idx_flood_ts  ON flood(timestamp);
`);

// ── user_msg_stats: contadores leves de msgs apagadas/editadas por usuário ──
db.exec(`
  CREATE TABLE IF NOT EXISTS user_msg_stats (
    number TEXT PRIMARY KEY,
    deleted_count INTEGER NOT NULL DEFAULT 0,
    edited_count  INTEGER NOT NULL DEFAULT 0,
    last_update   INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS msg_events (
    msg_id    TEXT NOT NULL,
    kind      TEXT NOT NULL CHECK(kind IN ('del','edit')),
    number    TEXT,
    group_jid TEXT,
    ts        INTEGER NOT NULL,
    PRIMARY KEY (msg_id, kind)
  );

  CREATE INDEX IF NOT EXISTS idx_msg_events_msg ON msg_events(msg_id);
`);

// ── LISTA DE TRANSMISSÃO ┣━━━━━━━━━━━━━━
db.exec(`
  CREATE TABLE IF NOT EXISTS listatm (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    group_jid TEXT    NOT NULL UNIQUE
  );
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS akinator_historico (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    number     TEXT    NOT NULL,
    acertou    INTEGER NOT NULL DEFAULT 0,
    personagem TEXT,
    perguntas  INTEGER NOT NULL DEFAULT 0,
    jogado_at  INTEGER NOT NULL
  );
`);



const ins = (k, v) => db.prepare("INSERT OR IGNORE INTO config (key,value) VALUES (?,?)").run(k,v);
ins("prefix","!"); ins("flood_max","5"); ins("flood_tempo","5000"); ins("warn_max","3");

// ── SEED DO DONO PRINCIPAL (fixo) ┣━━━━━━━━━━━━━━
// O criador do bot é imutável: nunca pode ser removido nem rebaixado.
const NUMERO_DONO_PADRAO = "559991412263";
// Donos antigos a remover automaticamente na inicialização.
const DONOS_LEGADOS_REMOVER = ["554891629966"];
db.prepare("INSERT OR REPLACE INTO config (key,value) VALUES ('dono_principal', ?)").run(NUMERO_DONO_PADRAO);
const donosExistentes = db.prepare("SELECT COUNT(*) as t FROM donos").get();
if (donosExistentes.t === 0) {
  db.prepare("INSERT OR IGNORE INTO donos(number) VALUES(?)").run(NUMERO_DONO_PADRAO);
  logger.info(`Dono principal registrado: ${NUMERO_DONO_PADRAO}`);
}
db.prepare("INSERT OR IGNORE INTO donos(number) VALUES(?)").run(NUMERO_DONO_PADRAO);
for (const n of DONOS_LEGADOS_REMOVER) {
  try { db.prepare("DELETE FROM donos WHERE number=?").run(n); } catch {}
}

// ── RANK BANIDOS (não aparecem no rankativo, mas msgs continuam contando) ──
db.exec(`
  CREATE TABLE IF NOT EXISTS rank_banidos (
    group_jid TEXT NOT NULL,
    number    TEXT NOT NULL,
    PRIMARY KEY (group_jid, number)
  );
`);

// ── STATEMENTS ┣━━━━━━━━━━━━━━
const S = {
  getUser:       db.prepare("SELECT * FROM users WHERE id = ?"),
  insUser:       db.prepare("INSERT INTO users(id,phone,name,created_at) VALUES(@id,@phone,@name,@created_at)"),
  logMsg:        db.prepare("INSERT INTO messages_log(user_id,content,direction,timestamp) VALUES(@user_id,@content,@direction,@timestamp)"),
  getDonos:      db.prepare("SELECT number FROM donos"),
  addDono:       db.prepare("INSERT OR IGNORE INTO donos(number) VALUES(?)"),
  rmDono:        db.prepare("DELETE FROM donos WHERE number=?"),
  getAdmins:     db.prepare("SELECT number FROM admins_bot"),
  addAdmin:      db.prepare("INSERT OR IGNORE INTO admins_bot(number) VALUES(?)"),
  rmAdmin:       db.prepare("DELETE FROM admins_bot WHERE number=?"),
  getBanned:     db.prepare("SELECT * FROM banned WHERE number=?"),
  addBanned:     db.prepare("INSERT OR REPLACE INTO banned(number,motivo,banned_at) VALUES(?,?,?)"),
  rmBanned:      db.prepare("DELETE FROM banned WHERE number=?"),
  listBanned:    db.prepare("SELECT * FROM banned"),
  getPrem:       db.prepare("SELECT * FROM premium WHERE number=?"),
  addPrem:       db.prepare("INSERT OR REPLACE INTO premium(number,expires,added_at) VALUES(?,?,?)"),
  rmPrem:        db.prepare("DELETE FROM premium WHERE number=?"),
  listPrem:      db.prepare("SELECT * FROM premium"),
  addWarn:       db.prepare("INSERT INTO warns(number,group_jid,motivo,warned_at) VALUES(?,?,?,?)"),
  getWarns:      db.prepare("SELECT * FROM warns WHERE number=? AND group_jid=?"),
  cntWarns:      db.prepare("SELECT COUNT(*) as t FROM warns WHERE number=? AND group_jid=?"),
  clrWarns:      db.prepare("DELETE FROM warns WHERE number=? AND group_jid=?"),
  clrWarnsGroup: db.prepare("DELETE FROM warns WHERE group_jid=?"),
  listGrpWarns:  db.prepare("SELECT number, COUNT(*) as total FROM warns WHERE group_jid=? GROUP BY number ORDER BY total DESC"),
  rmOneWarn:     db.prepare("DELETE FROM warns WHERE id=(SELECT id FROM warns WHERE number=? AND group_jid=? ORDER BY warned_at DESC LIMIT 1)"),
  addFlood:      db.prepare("INSERT INTO flood(number,timestamp) VALUES(?,?)"),
  cntFlood:      db.prepare("SELECT COUNT(*) as t FROM flood WHERE number=? AND timestamp>?"),
  clnFlood:      db.prepare("DELETE FROM flood WHERE timestamp<?"),
  clrFloodUser:  db.prepare("DELETE FROM flood WHERE number=?"),
  getCfg:        db.prepare("SELECT value FROM config WHERE key=?"),
  setCfg:        db.prepare("INSERT INTO config(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value"),
  getGrpCfg:     db.prepare("SELECT value FROM group_config WHERE group_jid=? AND key=?"),
  setGrpCfg:     db.prepare("INSERT INTO group_config(group_jid,key,value) VALUES(?,?,?) ON CONFLICT(group_jid,key) DO UPDATE SET value=excluded.value"),
  delGrpCfg:     db.prepare("DELETE FROM group_config WHERE group_jid=? AND key=?"),
  getAL:         db.prepare("SELECT group_jid FROM antilink"),
  addAL:         db.prepare("INSERT OR IGNORE INTO antilink(group_jid) VALUES(?)"),
  rmAL:          db.prepare("DELETE FROM antilink WHERE group_jid=?"),
  hasAL:         db.prepare("SELECT 1 FROM antilink WHERE group_jid=?"),
  getBV:         db.prepare("SELECT * FROM bv WHERE group_jid=?"),
  setBV:         db.prepare("INSERT INTO bv(group_jid,mensagem) VALUES(?,?) ON CONFLICT(group_jid) DO UPDATE SET mensagem=excluded.mensagem"),
  rmBV:          db.prepare("DELETE FROM bv WHERE group_jid=?"),
  getDesp:       db.prepare("SELECT * FROM despedida WHERE group_jid=?"),
  setDesp:       db.prepare("INSERT INTO despedida(group_jid,mensagem) VALUES(?,?) ON CONFLICT(group_jid) DO UPDATE SET mensagem=excluded.mensagem"),
  rmDesp:        db.prepare("DELETE FROM despedida WHERE group_jid=?"),
  criaEnq:       db.prepare("INSERT INTO enquetes(group_jid,pergunta,opcoes,criado_por,criado_at) VALUES(?,?,?,?,?)"),
  getEnq:        db.prepare("SELECT * FROM enquetes WHERE group_jid=? AND ativo=1 ORDER BY id DESC LIMIT 1"),
  encEnq:        db.prepare("UPDATE enquetes SET ativo=0 WHERE id=?"),
  votaEnq:       db.prepare("INSERT OR REPLACE INTO enquete_votos(enquete_id,number,opcao) VALUES(?,?,?)"),
  getVotos:      db.prepare("SELECT opcao,COUNT(*) as total FROM enquete_votos WHERE enquete_id=? GROUP BY opcao"),
  addNota:       db.prepare("INSERT INTO notas(group_jid,titulo,conteudo,criado_por,criado_at) VALUES(?,?,?,?,?)"),
  getNotas:      db.prepare("SELECT * FROM notas WHERE group_jid=?"),
  getNota:       db.prepare("SELECT * FROM notas WHERE group_jid=? AND LOWER(titulo)=LOWER(?)"),
  rmNota:        db.prepare("DELETE FROM notas WHERE group_jid=? AND LOWER(titulo)=LOWER(?)"),
  // ── MUTED (mute por pessoa: bot apaga as msgs dela) ──
  addMuted:      db.prepare("INSERT OR REPLACE INTO muted(group_jid,number,muted_at) VALUES(?,?,?)"),
  rmMuted:       db.prepare("DELETE FROM muted WHERE group_jid=? AND number=?"),
  isMuted:       db.prepare("SELECT 1 FROM muted WHERE group_jid=? AND number=?"),
  listMuted:     db.prepare("SELECT number,muted_at FROM muted WHERE group_jid=?"),
  // ── ACTIVITY (contagem por tipo) ──
  incActivity:   db.prepare(`INSERT INTO activity(group_jid,number,type,total) VALUES(?,?,?,1)
                              ON CONFLICT(group_jid,number,type) DO UPDATE SET total=total+1`),
  getActivityUser: db.prepare("SELECT type,total FROM activity WHERE group_jid=? AND number=?"),
  getActivityRank: db.prepare(`
    SELECT a.number, SUM(a.total) as total
      FROM activity a
     WHERE a.group_jid=?
       AND NOT EXISTS (
         SELECT 1 FROM rank_banidos rb
          WHERE rb.group_jid=a.group_jid AND rb.number=a.number
       )
     GROUP BY a.number
     ORDER BY total DESC
     LIMIT ?
  `),
  // ── ACTIVITY (manipulação manual por adm/dono) ──
  setActivityVal:  db.prepare(`INSERT INTO activity(group_jid,number,type,total) VALUES(?,?,?,?)
                                ON CONFLICT(group_jid,number,type) DO UPDATE SET total=excluded.total`),
  addActivityVal:  db.prepare(`INSERT INTO activity(group_jid,number,type,total) VALUES(?,?,?,?)
                                ON CONFLICT(group_jid,number,type) DO UPDATE SET total=total+excluded.total`),
  subActivityVal:  db.prepare(`UPDATE activity SET total = MAX(0, total - ?)
                                WHERE group_jid=? AND number=? AND type=?`),
  delActivityType: db.prepare(`DELETE FROM activity WHERE group_jid=? AND number=? AND type=?`),
  delActivityUser: db.prepare(`DELETE FROM activity WHERE group_jid=? AND number=?`),
  getActivityRows: db.prepare(`SELECT type,total FROM activity WHERE group_jid=? AND number=?`),
  // ── RANK BANIDOS ──
  addRankBan:   db.prepare("INSERT OR IGNORE INTO rank_banidos(group_jid,number) VALUES(?,?)"),
  rmRankBan:    db.prepare("DELETE FROM rank_banidos WHERE group_jid=? AND number=?"),
  isRankBan:    db.prepare("SELECT 1 FROM rank_banidos WHERE group_jid=? AND number=?"),
  listRankBan:  db.prepare("SELECT number FROM rank_banidos WHERE group_jid=?"),
  // ── PALAVRÕES ──
  addPal:        db.prepare("INSERT OR IGNORE INTO palavroes(group_jid,palavra) VALUES(?,?)"),
  rmPal:         db.prepare("DELETE FROM palavroes WHERE group_jid=? AND palavra=?"),
  listPal:       db.prepare("SELECT palavra FROM palavroes WHERE group_jid=?"),
  hasPal:        db.prepare("SELECT 1 FROM palavroes WHERE group_jid=? AND palavra=?"),
  addLN:         db.prepare("INSERT OR IGNORE INTO lista_negra(group_jid,number) VALUES(?,?)"),
  rmLN:          db.prepare("DELETE FROM lista_negra WHERE group_jid=? AND number=?"),
  listLN:        db.prepare("SELECT number FROM lista_negra WHERE group_jid=?"),
  hasLN:         db.prepare("SELECT 1 FROM lista_negra WHERE group_jid=? AND number=?"),
  // ── BV2 (boas-vindas com foto) ──
  getBV2:        db.prepare("SELECT * FROM bv2 WHERE group_jid=?"),
  setBV2:        db.prepare(`INSERT INTO bv2(group_jid,mensagem,imagem_url) VALUES(?,?,?)
                              ON CONFLICT(group_jid) DO UPDATE SET mensagem=excluded.mensagem, imagem_url=excluded.imagem_url`),
  rmBV2:         db.prepare("DELETE FROM bv2 WHERE group_jid=?"),
};

// ── FUNÇÕES ┣━━━━━━━━━━━━━━

// ════════════════════════════════════════════════════════════════════════════
// CACHES EM MEMÓRIA — hot path
// Reduz drasticamente queries SQLite em cada mensagem recebida.
// Invalidação manual nas funções de escrita.
// ════════════════════════════════════════════════════════════════════════════
const _USER_CACHE_MAX  = 2000;
const _GCFG_CACHE_MAX  = 5000;
const _PREM_TTL_MS     = 30_000;

const _cacheUser        = new Map();   // phone   -> user row
const _cacheConfig      = new Map();   // key     -> value|null
const _cacheGroupConfig = new Map();   // g|k     -> value|null
const _cacheDonos       = { data: null };
const _cacheAdmins      = { data: null };
const _cacheBanned      = new Map();   // number  -> bool
const _cachePremium     = new Map();   // number  -> { ok, checkedAt }

function _capMap(map, max) {
  if (map.size <= max) return;
  // Remove o mais antigo (Map mantém ordem de inserção)
  const it = map.keys();
  const toDrop = map.size - Math.floor(max * 0.9);
  for (let i = 0; i < toDrop; i++) map.delete(it.next().value);
}

function getOrCreateUser(phone, name) {
  let u = _cacheUser.get(phone);
  if (u) return u;
  u = S.getUser.get(phone);
  if (!u) {
    S.insUser.run({ id: phone, phone, name: name || phone, created_at: Date.now() });
    u = S.getUser.get(phone);
  }
  if (u) { _cacheUser.set(phone, u); _capMap(_cacheUser, _USER_CACHE_MAX); }
  return u;
}
// ── logMessage com escrita em batch ┣━━━━━━━━━━━━━━
// Acumula inserções em memória e persiste em uma única transação a cada 2s.
// Isso reduz drasticamente a carga de I/O em grupos movimentados sem perder logs.
const _logQueue = [];
let _logTimer = null;
const _logFlush = db.transaction((rows) => {
  for (const r of rows) S.logMsg.run(r);
});
function _scheduleFlush() {
  if (_logTimer) return;
  _logTimer = setTimeout(() => {
    _logTimer = null;
    if (!_logQueue.length) return;
    const rows = _logQueue.splice(0, _logQueue.length);
    try { _logFlush(rows); } catch { /* silencia falha de log */ }
  }, 2000).unref?.() ?? setTimeout(() => {}, 0);
}
function logMessage(uid, content, dir) {
  _logQueue.push({ user_id: uid, content, direction: dir, timestamp: Date.now() });
  if (_logQueue.length >= 200) {
    // Flush imediato se a fila crescer demais (burst)
    clearTimeout(_logTimer); _logTimer = null;
    const rows = _logQueue.splice(0, _logQueue.length);
    try { _logFlush(rows); } catch {}
  } else {
    _scheduleFlush();
  }
}

function getDonos()       {
  if (!_cacheDonos.data) _cacheDonos.data = S.getDonos.all().map(r => r.number);
  return _cacheDonos.data;
}
function addDonoDB(n)     { S.addDono.run(n); _cacheDonos.data = null; }
function removeDonoDB(n)  { S.rmDono.run(n);  _cacheDonos.data = null; }

function getAdmins()      {
  if (!_cacheAdmins.data) _cacheAdmins.data = S.getAdmins.all().map(r => r.number);
  return _cacheAdmins.data;
}
function addAdminDB(n)    { S.addAdmin.run(n); _cacheAdmins.data = null; }
function removeAdminDB(n) { S.rmAdmin.run(n);  _cacheAdmins.data = null; }

function isBanned(n)             {
  if (_cacheBanned.has(n)) return _cacheBanned.get(n);
  const v = !!S.getBanned.get(n);
  _cacheBanned.set(n, v); _capMap(_cacheBanned, 5000);
  return v;
}
function banUser(n, m="")        { S.addBanned.run(n, m, Date.now()); _cacheBanned.set(n, true); }
function unbanUser(n)            { S.rmBanned.run(n); _cacheBanned.set(n, false); }
function listBanned()            { return S.listBanned.all(); }

function isPremium(n) {
  const now = Date.now();
  const c = _cachePremium.get(n);
  if (c && c.checkedAt + _PREM_TTL_MS > now) return c.ok;
  const r = S.getPrem.get(n);
  let ok = false;
  if (r) {
    if (r.expires < now) { S.rmPrem.run(n); ok = false; }
    else ok = true;
  }
  _cachePremium.set(n, { ok, checkedAt: now });
  _capMap(_cachePremium, 5000);
  return ok;
}
function addPremium(n, dias=30)  { S.addPrem.run(n, Date.now() + dias * 86_400_000, Date.now()); _cachePremium.delete(n); }
function removePremium(n)        { S.rmPrem.run(n); _cachePremium.delete(n); }
function listPremium()           { return S.listPrem.all(); }

function addWarn(n, g, m="")    { S.addWarn.run(n, g, m, Date.now()); return S.cntWarns.get(n, g).t; }
function getWarns(n, g)         { return S.getWarns.all(n, g); }
function countWarns(n, g)       { return S.cntWarns.get(n, g).t; }
function clearWarns(n, g)       { S.clrWarns.run(n, g); }
function clearWarnsGroup(g)     { return S.clrWarnsGroup.run(g).changes || 0; }
function listWarnsByGroup(g)    { return S.listGrpWarns.all(g); }
function removeOneWarn(n, g)    { S.rmOneWarn.run(n, g); }

function registrarFlood(n)       { S.addFlood.run(n, Date.now()); }
function contarFlood(n, ms)      { return S.cntFlood.get(n, Date.now()-ms).t; }
function limparFlood(ms = 60_000) { S.clnFlood.run(Date.now()- Math.max(60_000, ms)); }
function resetarFlood(n)         { S.clrFloodUser.run(n); }

function getConfig(k, d="")     {
  if (_cacheConfig.has(k)) { const v = _cacheConfig.get(k); return v == null ? d : v; }
  const r = S.getCfg.get(k);
  const v = r ? r.value : null;
  _cacheConfig.set(k, v);
  return v == null ? d : v;
}
function setConfig(k, v)        {
  const val = String(v);
  S.setCfg.run(k, val);
  _cacheConfig.set(k, val);
}

function getGroupConfig(g, k, d=null) {
  const ck = g + "\u0001" + k;
  if (_cacheGroupConfig.has(ck)) { const v = _cacheGroupConfig.get(ck); return v == null ? d : v; }
  const r = S.getGrpCfg.get(g, k);
  const v = r ? r.value : null;
  _cacheGroupConfig.set(ck, v);
  _capMap(_cacheGroupConfig, _GCFG_CACHE_MAX);
  return v == null ? d : v;
}
function setGroupConfig(g, k, v)      {
  const val = String(v);
  S.setGrpCfg.run(g, k, val);
  _cacheGroupConfig.set(g + "\u0001" + k, val);
}
function delGroupConfig(g, k)         {
  S.delGrpCfg.run(g, k);
  _cacheGroupConfig.set(g + "\u0001" + k, null);
}

function getAntilinkGrupos()    { return S.getAL.all().map(r => r.group_jid); }
function addAntilink(j)         { S.addAL.run(j); }
function removeAntilink(j)      { S.rmAL.run(j); }
function hasAntilink(j)         { return !!S.hasAL.get(j); }

function getBV(j)               { return S.getBV.get(j) || null; }
function setBV(j, m)            { S.setBV.run(j, m); }
function removeBV(j)            { S.rmBV.run(j); }
function hasBV(j)               { return !!S.getBV.get(j); }

function getDesp(j)             { return S.getDesp.get(j) || null; }
function setDesp(j, m)          { S.setDesp.run(j, m); }
function removeDesp(j)          { S.rmDesp.run(j); }
function hasDesp(j)             { return !!S.getDesp.get(j); }

function criarEnquete(j, p, o, a)   { return S.criaEnq.run(j, p, JSON.stringify(o), a, Date.now()).lastInsertRowid; }
function getEnqueteAtiva(j)         { return S.getEnq.get(j) || null; }
function encerrarEnquete(id)        { S.encEnq.run(id); }
function votarEnquete(id, n, op)    { S.votaEnq.run(id, n, op); }
function getVotosEnquete(id)        { return S.getVotos.all(id); }

function addNota(j, t, c, a)     { S.addNota.run(j, t, c, a, Date.now()); }
function getNotas(j)             { return S.getNotas.all(j); }
function getNota(j, t)           { return S.getNota.get(j, t) || null; }
function removeNota(j, t)        { S.rmNota.run(j, t); }

// ── Donos com principal ──
function getDonoPrincipal()      { return NUMERO_DONO_PADRAO; }
function isDonoPrincipal(n)      { return String(n).replace(/\D/g, "") === NUMERO_DONO_PADRAO; }

// ── Mute por pessoa ──
function muteUser(g, n)          { S.addMuted.run(g, n, Date.now()); }
function unmuteUser(g, n)        { S.rmMuted.run(g, n); }
function isMutedUser(g, n)       { return !!S.isMuted.get(g, n); }
function listMutedUsers(g)       { return S.listMuted.all(g); }

// ── Atividade ──
function registrarAtividade(g, n, type) {
  if (!g || !n || !type) return;
  S.incActivity.run(g, n, type);
}
function getAtividadeUsuario(g, n) {
  const rows = S.getActivityUser.all(g, n);
  const r = { msg: 0, cmd: 0, audio: 0, fig: 0, video: 0, total: 0 };
  for (const row of rows) {
    if (row.type in r) r[row.type] = row.total;
    r.total += row.total;
  }
  return r;
}
function getRankAtividade(g, limit = 5) {
  return S.getActivityRank.all(g, limit);
}

// ── Atividade: manipulação manual (dono) ──
const ACT_TYPES = ["msg","cmd","audio","fig","video"];

function setAtividadeMsg(g, n, qtd) {
  if (!g || !n) return;
  const v = Math.max(0, Number(qtd) || 0);
  S.setActivityVal.run(g, n, "msg", v);
}
function addAtividadeMsg(g, n, qtd) {
  if (!g || !n) return;
  const v = Math.max(0, Number(qtd) || 0);
  if (v === 0) return;
  S.addActivityVal.run(g, n, "msg", v);
}
function removerAtividadeMsg(g, n, qtd) {
  if (!g || !n) return;
  if (qtd === "all" || qtd === true) {
    S.delActivityType.run(g, n, "msg");
    return;
  }
  const v = Math.max(0, Number(qtd) || 0);
  if (v === 0) return;
  S.subActivityVal.run(v, g, n, "msg");
}
function transferirAtividade(g, deN, paraN) {
  if (!g || !deN || !paraN || deN === paraN) return { transferido: {} };
  const rows = S.getActivityRows.all(g, deN);
  const transferido = {};
  const tx = db.transaction(() => {
    for (const r of rows) {
      if (!r.total) continue;
      S.addActivityVal.run(g, paraN, r.type, r.total);
      transferido[r.type] = (transferido[r.type] || 0) + r.total;
    }
    S.delActivityUser.run(g, deN);
  });
  tx();
  return { transferido };
}

// ── Rank banidos (não aparecem no rankativo, mas msgs continuam contando) ──
function addRankBan(g, n)    { S.addRankBan.run(g, n); }
function removeRankBan(g, n) { S.rmRankBan.run(g, n); }
function isRankBan(g, n)     { return !!S.isRankBan.get(g, n); }
function listRankBan(g)      { return S.listRankBan.all(g).map(r => r.number); }

// ── PALAVRÕES ──
function addPalavrao(g, p)    { S.addPal.run(g, p.toLowerCase()); }
function removePalavrao(g, p) { S.rmPal.run(g, p.toLowerCase()); }
function listPalavroes(g)     { return S.listPal.all(g).map(r => r.palavra); }
function hasPalavrao(g, p)    { return !!S.hasPal.get(g, p.toLowerCase()); }

// ── LISTA NEGRA ──
function addListaNegra(g, n)    { S.addLN.run(g, n); }
function removeListaNegra(g, n) { S.rmLN.run(g, n); }
function listListaNegra(g)      { return S.listLN.all(g).map(r => r.number); }
function isListaNegra(g, n)     { return !!S.hasLN.get(g, n); }

// ── BV2 (boas-vindas com foto) ──
function getBV2(g)            { return S.getBV2.get(g) || null; }
function setBV2(g, msg, url)  { S.setBV2.run(g, msg || "", url || ""); }
function removeBV2(g)         { S.rmBV2.run(g); }
function hasBV2(g)            { const r = S.getBV2.get(g); return !!(r && (r.mensagem || r.imagem_url)); }

// ── ANTI-* (mídia) — usa group_config ──
// Tipos suportados: imagem, video, audio, figurinha, documento, contato, localizacao,
//                   linkgp, fake
// Estado: "off" (default) | "adv" | "ban"
const ANTI_TIPOS = [
  "imagem","video","audio","figurinha","documento",
  "contato","localizacao","linkgp","fake","payment",
];
function getAnti(g, tipo)     { return getGroupConfig(g, `anti_${tipo}`, "off"); }
function setAnti(g, tipo, m)  { setGroupConfig(g, `anti_${tipo}`, m); }

// ── ANTI-FLOOD (modo: off | adv | ban) ──
function getAntifloodModo()    { return getConfig("antiflood_modo", "off"); }
function setAntifloodModo(m)   { setConfig("antiflood_modo", m); }

// ── AUTOFIG (por grupo) ──
function getAutofig(g)         { return getGroupConfig(g, "autofig", "off") === "on"; }
function setAutofig(g, on)     { setGroupConfig(g, "autofig", on ? "on" : "off"); }

// ── ANTIPV / ANTICALL (globais, do dono) ──
// antipv: "off" (responde) | "ignore" | "block"
function getAntipv()           { return getConfig("antipv", "off"); }
function setAntipv(v)          { setConfig("antipv", v); }
function getAnticall()         { return getConfig("anticall", "off") === "on"; }
function setAnticall(on)       { setConfig("anticall", on ? "on" : "off"); }

// ── LEGENDAS BV / SAIU (1 = bv simples, 2 = bv com foto) ──
function getLegenda(g, key, def="") { return getGroupConfig(g, key, def); }
function setLegenda(g, key, val)    { setGroupConfig(g, key, val); }

// ── user_msg_stats (deletadas / editadas) ──
const SUS = {
  inc: db.prepare(`
    INSERT INTO user_msg_stats(number, deleted_count, edited_count, last_update)
      VALUES (?, CASE WHEN ?='del' THEN 1 ELSE 0 END,
                 CASE WHEN ?='edit' THEN 1 ELSE 0 END, ?)
    ON CONFLICT(number) DO UPDATE SET
      deleted_count = deleted_count + CASE WHEN excluded.deleted_count > 0 THEN 1 ELSE 0 END,
      edited_count  = edited_count  + CASE WHEN excluded.edited_count  > 0 THEN 1 ELSE 0 END,
      last_update   = excluded.last_update
  `),
  get: db.prepare(`SELECT deleted_count, edited_count FROM user_msg_stats WHERE number=?`),
};
function incDeletedMsg(n) { if (n) SUS.inc.run(n, "del",  "del",  Date.now()); }
function incEditedMsg(n)  { if (n) SUS.inc.run(n, "edit", "edit", Date.now()); }
function getMsgStats(n)   {
  const r = n ? SUS.get.get(n) : null;
  return { deleted: r?.deleted_count || 0, edited: r?.edited_count || 0 };
}

const SME = {
  log: db.prepare(`
    INSERT INTO msg_events(msg_id, kind, number, group_jid, ts)
      VALUES(?,?,?,?,?)
    ON CONFLICT(msg_id, kind) DO UPDATE SET
      number=excluded.number,
      group_jid=excluded.group_jid,
      ts=excluded.ts
  `),
  get: db.prepare(`SELECT kind, number, group_jid, ts FROM msg_events WHERE msg_id=? ORDER BY ts DESC`),
};
function logMsgEvent(msgId, kind, number, groupJid, ts = Date.now()) {
  if (!msgId || (kind !== "del" && kind !== "edit")) return;
  SME.log.run(String(msgId), kind, number || "", groupJid || "", ts);
}
function getMsgEvents(msgId) {
  return msgId ? SME.get.all(String(msgId)) : [];
}


// ── Limpeza automática do messages_log (mantém últimos 7 dias) ┣━━━━━━━━━━━━━━
// Roda uma vez por hora em background para não deixar a tabela crescer infinito.
(function agendarLimpezaLog() {
  const _clean = () => {
    try {
      const limite = Date.now() - 7 * 24 * 60 * 60_000; // 7 dias
      db.prepare("DELETE FROM messages_log WHERE timestamp < ?").run(limite);
    } catch {}
  };
  _clean(); // roda na inicialização
  setInterval(_clean, 60 * 60_000).unref?.(); // depois a cada hora
})();

export {
  db,
  getOrCreateUser, logMessage,
  getDonos, addDonoDB, removeDonoDB,
  getAdmins, addAdminDB, removeAdminDB,
  isBanned, banUser, unbanUser, listBanned,
  isPremium, addPremium, removePremium, listPremium,
  addWarn, getWarns, countWarns, clearWarns, clearWarnsGroup, listWarnsByGroup, removeOneWarn,
  registrarFlood, contarFlood, limparFlood, resetarFlood,
  getConfig, setConfig,
  getGroupConfig, setGroupConfig, delGroupConfig,
  getAntilinkGrupos, addAntilink, removeAntilink, hasAntilink,
  getBV, setBV, removeBV, hasBV,
  getDesp, setDesp, removeDesp, hasDesp,
  criarEnquete, getEnqueteAtiva, encerrarEnquete, votarEnquete, getVotosEnquete,
  addNota, getNotas, getNota, removeNota,
  getDonoPrincipal, isDonoPrincipal,
  muteUser, unmuteUser, isMutedUser, listMutedUsers,
  registrarAtividade, getAtividadeUsuario, getRankAtividade,
  setAtividadeMsg, addAtividadeMsg, removerAtividadeMsg, transferirAtividade,
  addRankBan, removeRankBan, isRankBan, listRankBan,
  // ── novos sistemas ──
  addPalavrao, removePalavrao, listPalavroes, hasPalavrao,
  addListaNegra, removeListaNegra, listListaNegra, isListaNegra,
  getBV2, setBV2, removeBV2, hasBV2,
  ANTI_TIPOS, getAnti, setAnti,
  getAntifloodModo, setAntifloodModo,
  getAutofig, setAutofig,
  getAntipv, setAntipv, getAnticall, setAnticall,
  getLegenda, setLegenda,
  // ── stats de msgs apagadas/editadas ──
  incDeletedMsg, incEditedMsg, getMsgStats, logMsgEvent, getMsgEvents,
  // ── lista de transmissão ──
  addListaTm, removeListaTm, getListaTm, hasListaTm,
  // ── aluguel ──
  isAlugado,
  // ── akinator histórico ──
  akinatorSalvar, akinatorStats, akinatorHistorico,
};

// ── LISTA DE TRANSMISSÃO ┣━━━━━━━━━━━━━━
function addListaTm(jid)    { db.prepare("INSERT OR IGNORE INTO listatm(group_jid) VALUES(?)").run(jid); }
function removeListaTm(jid) { db.prepare("DELETE FROM listatm WHERE group_jid=?").run(jid); }
function getListaTm()       { return db.prepare("SELECT id, group_jid FROM listatm ORDER BY id").all(); }
function hasListaTm(jid)    { return !!db.prepare("SELECT 1 FROM listatm WHERE group_jid=?").get(jid); }

// ── AKINATOR HISTÓRICO ┣━━━━━━━━━━━━━━
function akinatorSalvar(number, acertou, personagem, perguntas) {
  db.prepare(
    "INSERT INTO akinator_historico (number, acertou, personagem, perguntas, jogado_at) VALUES (?,?,?,?,?)"
  ).run(number, acertou ? 1 : 0, personagem || null, perguntas || 0, Date.now());
}

function akinatorStats(number) {
  const total  = db.prepare("SELECT COUNT(*) as c FROM akinator_historico WHERE number=?").get(number)?.c || 0;
  const acertos = db.prepare("SELECT COUNT(*) as c FROM akinator_historico WHERE number=? AND acertou=1").get(number)?.c || 0;
  return { total, acertos, erros: total - acertos };
}

function akinatorHistorico() {
  const total   = db.prepare("SELECT COUNT(*) as c FROM akinator_historico").get()?.c || 0;
  const acertos = db.prepare("SELECT COUNT(*) as c FROM akinator_historico WHERE acertou=1").get()?.c || 0;
  const topJogadores = db.prepare(
    "SELECT number, COUNT(*) as partidas, SUM(acertou) as acertos FROM akinator_historico GROUP BY number ORDER BY partidas DESC LIMIT 5"
  ).all();
  return { total, acertos, erros: total - acertos, topJogadores };
}

// Consulta direta para evitar dependência circular no ESM
function isAlugado(jid) {
  try {
    const row = db.prepare("SELECT horas FROM aluguel WHERE group_jid=?").get(jid);
    return !!(row && Number(row.horas) > 0);
  } catch {
    return false;
  }
}

const dbApi = {
  db: db,
  getOrCreateUser: getOrCreateUser,
  logMessage: logMessage,
  getDonos: getDonos,
  addDonoDB: addDonoDB,
  removeDonoDB: removeDonoDB,
  getAdmins: getAdmins,
  addAdminDB: addAdminDB,
  removeAdminDB: removeAdminDB,
  isBanned: isBanned,
  banUser: banUser,
  unbanUser: unbanUser,
  listBanned: listBanned,
  isPremium: isPremium,
  addPremium: addPremium,
  removePremium: removePremium,
  listPremium: listPremium,
  addWarn: addWarn,
  getWarns: getWarns,
  countWarns: countWarns,
  clearWarns: clearWarns,
  clearWarnsGroup: clearWarnsGroup,
  listWarnsByGroup: listWarnsByGroup,
  removeOneWarn: removeOneWarn,
  registrarFlood: registrarFlood,
  contarFlood: contarFlood,
  limparFlood: limparFlood,
  resetarFlood: resetarFlood,
  getConfig: getConfig,
  setConfig: setConfig,
  getGroupConfig: getGroupConfig,
  setGroupConfig: setGroupConfig,
  delGroupConfig: delGroupConfig,
  getAntilinkGrupos: getAntilinkGrupos,
  addAntilink: addAntilink,
  removeAntilink: removeAntilink,
  hasAntilink: hasAntilink,
  getBV: getBV,
  setBV: setBV,
  removeBV: removeBV,
  hasBV: hasBV,
  getDesp: getDesp,
  setDesp: setDesp,
  removeDesp: removeDesp,
  hasDesp: hasDesp,
  criarEnquete: criarEnquete,
  getEnqueteAtiva: getEnqueteAtiva,
  encerrarEnquete: encerrarEnquete,
  votarEnquete: votarEnquete,
  getVotosEnquete: getVotosEnquete,
  addNota: addNota,
  getNotas: getNotas,
  getNota: getNota,
  removeNota: removeNota,
  getDonoPrincipal: getDonoPrincipal,
  isDonoPrincipal: isDonoPrincipal,
  muteUser: muteUser,
  unmuteUser: unmuteUser,
  isMutedUser: isMutedUser,
  listMutedUsers: listMutedUsers,
  registrarAtividade: registrarAtividade,
  getAtividadeUsuario: getAtividadeUsuario,
  getRankAtividade: getRankAtividade,
  setAtividadeMsg: setAtividadeMsg,
  addAtividadeMsg: addAtividadeMsg,
  removerAtividadeMsg: removerAtividadeMsg,
  transferirAtividade: transferirAtividade,
  addRankBan: addRankBan,
  removeRankBan: removeRankBan,
  isRankBan: isRankBan,
  listRankBan: listRankBan,
  addPalavrao: addPalavrao,
  removePalavrao: removePalavrao,
  listPalavroes: listPalavroes,
  hasPalavrao: hasPalavrao,
  addListaNegra: addListaNegra,
  removeListaNegra: removeListaNegra,
  listListaNegra: listListaNegra,
  isListaNegra: isListaNegra,
  getBV2: getBV2,
  setBV2: setBV2,
  removeBV2: removeBV2,
  hasBV2: hasBV2,
  ANTI_TIPOS: ANTI_TIPOS,
  getAnti: getAnti,
  setAnti: setAnti,
  getAntifloodModo: getAntifloodModo,
  setAntifloodModo: setAntifloodModo,
  getAutofig: getAutofig,
  setAutofig: setAutofig,
  getAntipv: getAntipv,
  setAntipv: setAntipv,
  getAnticall: getAnticall,
  setAnticall: setAnticall,
  getLegenda: getLegenda,
  setLegenda: setLegenda,
  incDeletedMsg: incDeletedMsg,
  incEditedMsg: incEditedMsg,
  getMsgStats: getMsgStats,
  logMsgEvent: logMsgEvent,
  getMsgEvents: getMsgEvents,
  addListaTm: addListaTm,
  removeListaTm: removeListaTm,
  getListaTm: getListaTm,
  hasListaTm: hasListaTm,
  isAlugado: isAlugado,
};
export default dbApi;
