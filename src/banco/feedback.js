import { fileURLToPath } from "node:url";
import { dirname as __pathDirname } from "node:path";
const __filename = fileURLToPath(import.meta.url);
const __dirname = __pathDirname(__filename);
import path from "node:path";
import Database from "better-sqlite3";

/**
 * ══════════════════════════════════════════════════════
 *  RAYSSA MD — banco/feedback.js
 *
 *  Armazenamento SQLite para avaliações de usuários.
 *  Sistema inspirado na Rayssa MD, reescrito para
 *  better-sqlite3 (síncrono) + padrãa Rayssa.
 *
 *  Tabelas:
 *    avaliacoes    — nota + comentário por usuário
 *    feedback_ctrl — contador de msgs p/ prompt automático
 * ══════════════════════════════════════════════════════
 */

// ── caminho do banco ┣━━━━━━━━━━━━━━
import fs from "node:fs";
const DATA_DIR = path.join(__dirname, '../../dados')
const DB_PATH  = path.join(DATA_DIR, 'feedback.db')
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true })

// ── lazy init ┣━━━━━━━━━━━━━━
let _db = null
function getDb() {
  if (_db) return _db
  _db = new Database(DB_PATH)
  _db.pragma('journal_mode = WAL')
  _db.exec(`
    CREATE TABLE IF NOT EXISTS avaliacoes (
      autor_jid   TEXT    PRIMARY KEY,
      nota        INTEGER NOT NULL CHECK(nota BETWEEN 0 AND 5),
      comentario  TEXT    NOT NULL DEFAULT '',
      data_aval   TEXT    NOT NULL DEFAULT '',
      data_coment TEXT    NOT NULL DEFAULT '',
      ts_aval     INTEGER NOT NULL DEFAULT 0,
      ts_coment   INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS feedback_ctrl (
      autor_jid TEXT    PRIMARY KEY,
      mensagens INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS bugs (
      id        INTEGER PRIMARY KEY AUTOINCREMENT,
      autor_jid TEXT    NOT NULL,
      numero    TEXT    NOT NULL DEFAULT '',
      nome      TEXT    NOT NULL DEFAULT '',
      texto     TEXT    NOT NULL,
      local     TEXT    NOT NULL DEFAULT '',
      ts        INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS sugestoes (
      id        INTEGER PRIMARY KEY AUTOINCREMENT,
      autor_jid TEXT    NOT NULL,
      numero    TEXT    NOT NULL DEFAULT '',
      nome      TEXT    NOT NULL DEFAULT '',
      texto     TEXT    NOT NULL,
      local     TEXT    NOT NULL DEFAULT '',
      ts        INTEGER NOT NULL DEFAULT 0
    );
  `)
  return _db
}

// ══════════════════════════════════════════════════════
//  BUGS & SUGESTÕES
// ══════════════════════════════════════════════════════

function salvarBug({ autorJid, numero, nome, texto, local }) {
  getDb().prepare(`
    INSERT INTO bugs (autor_jid, numero, nome, texto, local, ts)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(autorJid || '', numero || '', nome || '', String(texto || ''), local || '', Date.now())
}

function salvarSugestao({ autorJid, numero, nome, texto, local }) {
  getDb().prepare(`
    INSERT INTO sugestoes (autor_jid, numero, nome, texto, local, ts)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(autorJid || '', numero || '', nome || '', String(texto || ''), local || '', Date.now())
}

function listarBugs(limite = 30) {
  return getDb().prepare(`SELECT * FROM bugs ORDER BY ts DESC LIMIT ?`).all(limite)
}

function listarSugestoes(limite = 30) {
  return getDb().prepare(`SELECT * FROM sugestoes ORDER BY ts DESC LIMIT ?`).all(limite)
}

// ── helpers internos ┣━━━━━━━━━━━━━━

function hoje() {
  return new Date().toLocaleDateString('pt-BR')
}

function diasDesde(ts) {
  if (!ts) return 9999
  return Math.floor((Date.now() - ts) / 86_400_000)
}

// ── visual — estrelas com rayssa 🩷 ┣━━━━━━━━━━━━━━

const _ESTRELAS = [
  `✧✧✧✧✧`, // 0 — Péssimo
  '🩷🫙🫙🫙🫙',  // 1 — Muito ruim
  '🩷🩷🫙🫙🫙',  // 2 — Ruim
  '🩷🩷🩷🫙🫙',  // 3 — Bom
  '🩷🩷🩷🩷🫙',  // 4 — Muito bom
  '🩷🩷🩷🩷🩷',  // 5 — Perfeito
]

const _LABELS = [
  'Péssimo', 'Muito ruim', 'Ruim', 'Bom', 'Muito bom', 'Perfeito',
]

function estrelas(nota) {
  return _ESTRELAS[Math.max(0, Math.min(5, Number(nota)))]
}

function labelNota(nota) {
  return _LABELS[Math.max(0, Math.min(5, Number(nota)))]
}

// ── barrinha de progresso ┣━━━━━━━━━━━━━━

function barrinha(qtd, total) {
  if (!total) return '░░░░░░░░░░  0%'
  const pct    = qtd / total
  const filled = Math.round(pct * 10)
  return '▓'.repeat(filled) + '░'.repeat(10 - filled) + `  ${Math.round(pct * 100)}%`
}

// ══════════════════════════════════════════════════════
//  AVALIAÇÕES
// ══════════════════════════════════════════════════════

function existeAvaliacao(autorJid) {
  return !!getDb()
    .prepare('SELECT 1 FROM avaliacoes WHERE autor_jid = ?')
    .get(autorJid)
}

function getAvaliacao(autorJid) {
  return getDb()
    .prepare('SELECT * FROM avaliacoes WHERE autor_jid = ?')
    .get(autorJid)
}

function salvarAvaliacao(autorJid, nota) {
  getDb().prepare(`
    INSERT INTO avaliacoes (autor_jid, nota, data_aval, ts_aval, comentario, data_coment, ts_coment)
    VALUES (?, ?, ?, ?, '', '', 0)
    ON CONFLICT(autor_jid) DO UPDATE SET
      nota        = excluded.nota,
      data_aval   = excluded.data_aval,
      ts_aval     = excluded.ts_aval,
      comentario  = '',
      data_coment = '',
      ts_coment   = 0
  `).run(autorJid, Number(nota), hoje(), Date.now())
}

function removerAvaliacao(autorJid) {
  getDb()
    .prepare('DELETE FROM avaliacoes WHERE autor_jid = ?')
    .run(autorJid)
}

function atualizarComentario(autorJid, texto) {
  getDb().prepare(`
    UPDATE avaliacoes
    SET comentario = ?, data_coment = ?, ts_coment = ?
    WHERE autor_jid = ?
  `).run(texto, hoje(), Date.now(), autorJid)
}

function getEstatisticas() {
  const rows = getDb()
    .prepare('SELECT nota, COUNT(*) AS qtd FROM avaliacoes GROUP BY nota')
    .all()
  const stats = { 0: 0, 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, total: 0 }
  for (const r of rows) {
    stats[r.nota] = r.qtd
    stats.total  += r.qtd
  }
  return stats
}

function getComentariosAleatorios(nota = null, limite = 5) {
  if (nota !== null) {
    return getDb().prepare(`
      SELECT autor_jid, nota, comentario, data_coment
      FROM avaliacoes
      WHERE nota = ? AND comentario != ''
      ORDER BY RANDOM()
      LIMIT ?
    `).all(nota, limite)
  }
  return getDb().prepare(`
    SELECT autor_jid, nota, comentario, data_coment
    FROM avaliacoes
    WHERE comentario != ''
    ORDER BY RANDOM()
    LIMIT ?
  `).all(limite)
}

function diasDesdeAvaliacao(autorJid) {
  const row = getDb()
    .prepare('SELECT ts_aval FROM avaliacoes WHERE autor_jid = ?')
    .get(autorJid)
  return row ? diasDesde(row.ts_aval) : 9999
}

function diasDesdeComentario(autorJid) {
  const row = getDb()
    .prepare('SELECT ts_coment FROM avaliacoes WHERE autor_jid = ?')
    .get(autorJid)
  return row ? diasDesde(row.ts_coment) : 9999
}

// ══════════════════════════════════════════════════════
//  CONTADOR DE MENSAGENS — prompt automático de avaliação
//  Chame feedback.contarMensagem(autorJid) em um filtro
//  global (antes dos comandos) para acumular. Quando
//  atingir PROMPT_MSGS e o usuário ainda não avaliou,
//  retorna true → você envia o lembrete e reseta.
// ══════════════════════════════════════════════════════

const PROMPT_MSGS = 800

function contarMensagem(autorJid) {
  if (existeAvaliacao(autorJid)) return false  // já avaliou, ignora

  const d   = getDb()
  const row = d.prepare('SELECT mensagens FROM feedback_ctrl WHERE autor_jid = ?').get(autorJid)

  if (!row) {
    d.prepare('INSERT INTO feedback_ctrl (autor_jid, mensagens) VALUES (?, 1)').run(autorJid)
    return false
  }

  const novo = row.mensagens + 1
  if (novo >= PROMPT_MSGS) {
    d.prepare('DELETE FROM feedback_ctrl WHERE autor_jid = ?').run(autorJid)
    return true  // → hora de pedir avaliação!
  }

  d.prepare('UPDATE feedback_ctrl SET mensagens = ? WHERE autor_jid = ?').run(novo, autorJid)
  return false
}

function resetarContador(autorJid) {
  getDb()
    .prepare('DELETE FROM feedback_ctrl WHERE autor_jid = ?')
    .run(autorJid)
}

// ── exports ┣━━━━━━━━━━━━━━

export {
  // visual
  estrelas,
  labelNota,
  barrinha,
  // avaliações
  existeAvaliacao,
  getAvaliacao,
  salvarAvaliacao,
  removerAvaliacao,
  atualizarComentario,
  getEstatisticas,
  getComentariosAleatorios,
  diasDesdeAvaliacao,
  diasDesdeComentario,
  // bugs / sugestões
  salvarBug,
  salvarSugestao,
  listarBugs,
  listarSugestoes,
  // contador
  contarMensagem,
  resetarContador,
  PROMPT_MSGS,
};
