import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

// ╔══════════════════════════════════════════════════════════════╗
// ║   RAY MD — token.js                                         ║
// ║   Sistema de Chave-Token (gerado pelo site)                  ║
// ║   Token formato: RYMD-XXXXXX-XXXXXX                         ║
// ╰› 

// ── Banco de dados de tokens ┣━━━━━━━━━━━━━━
const DATA_DIR = path.join(process.cwd(), 'database')
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true })

const db = new Database(path.join(DATA_DIR, 'tokens_raymd.db'))
db.pragma('journal_mode = WAL')
db.exec(`
  CREATE TABLE IF NOT EXISTS tokens (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    token        TEXT    UNIQUE NOT NULL,
    plano_id     INTEGER NOT NULL,
    duracao_dias INTEGER NOT NULL,
    valor        REAL    NOT NULL,
    tipo         TEXT    NOT NULL DEFAULT 'pago',
    payment_id   TEXT,
    usado        INTEGER NOT NULL DEFAULT 0,
    user_jid     TEXT,
    grupo_jid    TEXT,
    criado_em    INTEGER NOT NULL,
    usado_em     INTEGER,
    expira_token INTEGER
  );

  CREATE TABLE IF NOT EXISTS token_sessoes (
    user_jid  TEXT PRIMARY KEY,
    token     TEXT NOT NULL,
    etapa     TEXT NOT NULL DEFAULT 'aguardando_link',
    criado_em INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS alugueis_token (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    user_jid     TEXT NOT NULL,
    grupo_jid    TEXT NOT NULL,
    token        TEXT NOT NULL,
    duracao_dias INTEGER NOT NULL,
    ativado_em   INTEGER NOT NULL,
    expira_em    INTEGER NOT NULL,
    status       TEXT NOT NULL DEFAULT 'ativo'
  );

  CREATE INDEX IF NOT EXISTS idx_grupo ON alugueis_token(grupo_jid);
  CREATE INDEX IF NOT EXISTS idx_user  ON alugueis_token(user_jid);
  CREATE INDEX IF NOT EXISTS idx_expira ON alugueis_token(expira_em);
`)

// Migração: nome_grupo em alugueis_token
try {
  const cols = db.prepare("PRAGMA table_info(alugueis_token)").all().map(c => c.name)
  if (!cols.includes('nome_grupo')) {
    db.exec("ALTER TABLE alugueis_token ADD COLUMN nome_grupo TEXT NOT NULL DEFAULT ''")
  }
} catch (e) { /* ignore */ }

// ── Planos Ray MD ┣━━━━━━━━━━━━━━
const PLANOS = [
  { id: 1, tempo:  7, valor:  8, label: '7 dias'  },
  { id: 2, tempo: 15, valor: 15, label: '15 dias' },
  { id: 3, tempo: 30, valor: 25, label: '30 dias' },
  { id: 0, tempo:  3, valor:  0, label: '3 dias',  tipo: 'teste' },
]

// ── Gerar token ┣━━━━━━━━━━━━━━
function gerarToken() {
  const p1 = crypto.randomBytes(3).toString('hex').toUpperCase()
  const p2 = crypto.randomBytes(3).toString('hex').toUpperCase()
  return `RYMD-${p1}-${p2}`
}

function criarToken({ plano_id, duracao_dias, valor, tipo = 'pago', payment_id = null }) {
  const token  = gerarToken()
  const agora  = Date.now()
  const expira = agora + 24 * 60 * 60 * 1000
  db.prepare(`
    INSERT INTO tokens (token, plano_id, duracao_dias, valor, tipo, payment_id, criado_em, expira_token)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(token, plano_id, duracao_dias, valor, tipo, payment_id, agora, expira)
  return token
}

function getToken(token) {
  const row = db.prepare('SELECT * FROM tokens WHERE token=?').get(token)
  if (!row) return null
  if (row.usado) return { ...row, erro: 'ja_usado' }
  if (row.expira_token && Date.now() > row.expira_token) return { ...row, erro: 'expirado' }
  return row
}

function marcarUsado(token, user_jid, grupo_jid) {
  db.prepare('UPDATE tokens SET usado=1, user_jid=?, grupo_jid=?, usado_em=? WHERE token=?')
    .run(user_jid, grupo_jid, Date.now(), token)
}

// ── Aluguéis ┣━━━━━━━━━━━━━━
function ativarAluguel(user_jid, grupo_jid, token, duracao_dias, nome_grupo = '') {
  const agora   = Date.now()
  const expira  = agora + duracao_dias * 24 * 60 * 60 * 1000
  db.prepare(`
    INSERT OR REPLACE INTO alugueis_token (user_jid, grupo_jid, token, duracao_dias, ativado_em, expira_em, status, nome_grupo)
    VALUES (?, ?, ?, ?, ?, ?, 'ativo', ?)
  `).run(user_jid, grupo_jid, token, duracao_dias, agora, expira, String(nome_grupo||''))
  return expira
}

function getAluguelGrupo(grupo_jid) {
  return db.prepare(`
    SELECT * FROM alugueis_token
    WHERE grupo_jid=? AND status='ativo' AND expira_em > ?
    ORDER BY expira_em DESC LIMIT 1
  `).get(grupo_jid, Date.now())
}

function processarExpiracoes() {
  const agora  = Date.now()
  const warn3d = agora + 3 * 24 * 60 * 60 * 1000
  const warn1d = agora + 1 * 24 * 60 * 60 * 1000

  const expirados = db.prepare(`
    UPDATE alugueis_token SET status='expirado' WHERE expira_em <= ? AND status='ativo'
    RETURNING *
  `).all(agora)

  const aviso3d = db.prepare(`
    SELECT * FROM alugueis_token
    WHERE status='ativo' AND expira_em <= ? AND expira_em > ?
  `).all(warn3d, warn1d)

  const aviso1d = db.prepare(`
    SELECT * FROM alugueis_token
    WHERE status='ativo' AND expira_em <= ? AND expira_em > ?
  `).all(warn1d, agora)

  return { expirados, aviso3d, aviso1d }
}

// ── Sessões ┣━━━━━━━━━━━━━━
function getSessaoToken(user_jid) {
  return db.prepare('SELECT * FROM token_sessoes WHERE user_jid=?').get(user_jid)
}

function setSessaoToken(user_jid, token) {
  db.prepare('INSERT OR REPLACE INTO token_sessoes (user_jid, token, etapa, criado_em) VALUES (?, ?, ?, ?)')
    .run(user_jid, token, 'aguardando_link', Date.now())
}

function delSessaoToken(user_jid) {
  db.prepare('DELETE FROM token_sessoes WHERE user_jid=?').run(user_jid)
}

// ── Detectar token ┣━━━━━━━━━━━━━━
function detectarToken(texto) {
  if (!texto) return null
  const match = String(texto).trim().match(/\b(RYMD-[A-F0-9]{6}-[A-F0-9]{6})\b/i)
  return match ? match[1].toUpperCase() : null
}

function listarTokens() {
  return db.prepare('SELECT * FROM tokens ORDER BY criado_em DESC LIMIT 100').all()
}

export {
  criarToken, getToken, marcarUsado,
  ativarAluguel, getAluguelGrupo, processarExpiracoes,
  getSessaoToken, setSessaoToken, delSessaoToken,
  detectarToken, listarTokens,
  PLANOS,
  // Exposto para token_sistema.js poder consultar alugueis_token
  db as _db,
};

const tokenApi = {
  criarToken: criarToken,
  getToken: getToken,
  marcarUsado: marcarUsado,
  ativarAluguel: ativarAluguel,
  getAluguelGrupo: getAluguelGrupo,
  processarExpiracoes: processarExpiracoes,
  getSessaoToken: getSessaoToken,
  setSessaoToken: setSessaoToken,
  delSessaoToken: delSessaoToken,
  detectarToken: detectarToken,
  listarTokens: listarTokens,
  PLANOS: PLANOS,
  _db: db,
};
export default tokenApi;
