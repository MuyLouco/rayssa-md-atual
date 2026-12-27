import { db } from "../banco/db.js";
import { logger } from "../ferramentas/logger.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — sistemas/ia_memoria.js                    \\
//   Memória persistente da IA atendente (SQLite)          \\
//                                                          \\
//   Estratégia de isolamento (sem misturar nada):          \\
//   • Perfil por NÚMERO (estilo de conversa, tom, etc.)    \\
//   • Conversa por (NÚMERO + SCOPE)                        \\
//       - SCOPE = jid do grupo  → conversa no grupo X      \\
//       - SCOPE = "pv"          → conversa no PV           \\
//   • Cada (number, scope) tem seu próprio histórico       \\
//     e seus próprios cid/rid/rcid (Gemini). Não há SELECT \\
//     que cruze usuários ou conversas.                     \\
// ════════════════════════════════════════════════════════ \\




// ── Schema ────────────────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS ia_perfis (
    number          TEXT PRIMARY KEY,
    nome            TEXT,
    estilo_json     TEXT NOT NULL DEFAULT '{}',
    total_msgs      INTEGER NOT NULL DEFAULT 0,
    primeiro_ts     INTEGER NOT NULL,
    ultimo_ts       INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS ia_conversas (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    number      TEXT NOT NULL,
    scope       TEXT NOT NULL,
    cid         TEXT,
    rid         TEXT,
    rcid        TEXT,
    criado_ts   INTEGER NOT NULL,
    ultimo_ts   INTEGER NOT NULL,
    UNIQUE(number, scope)
  );
  CREATE INDEX IF NOT EXISTS idx_ia_conv_num_scope ON ia_conversas(number, scope);

  CREATE TABLE IF NOT EXISTS ia_mensagens (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    conv_id   INTEGER NOT NULL,
    role      TEXT NOT NULL,   -- 'user' | 'assistant'
    text      TEXT NOT NULL,
    ts        INTEGER NOT NULL,
    FOREIGN KEY (conv_id) REFERENCES ia_conversas(id) ON DELETE CASCADE
  );
  CREATE INDEX IF NOT EXISTS idx_ia_msg_conv_ts ON ia_mensagens(conv_id, ts);

  -- Log compartilhado por GRUPO: guarda TODAS as mensagens de texto
  -- trocadas no grupo (não só as direcionadas à IA), pra que a Rayssa
  -- "leia" a conversa geral e saiba do que os membros falaram entre si
  -- (ex: André fala de algo, Monica pergunta depois — ela já sabe).
  CREATE TABLE IF NOT EXISTS ia_grupo_log (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    scope        TEXT NOT NULL,   -- jid do grupo
    autor_number TEXT NOT NULL,
    autor_nome   TEXT,
    role         TEXT NOT NULL DEFAULT 'user',  -- 'user' | 'assistant'
    text         TEXT NOT NULL,
    ts           INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_ia_grupo_log_scope_ts ON ia_grupo_log(scope, ts);
`);

// Apelido = nome que o usuário PEDIU pra ser chamado (ex: "me chama de
// Fofinho"), separado do nome do perfil do WhatsApp (pushName). Guardamos
// os dois: a IA usa o apelido no tratamento, mas ainda sabe o nome real
// do perfil (útil se precisar confirmar identidade, ex: dono do bot).
try { db.exec(`ALTER TABLE ia_perfis ADD COLUMN apelido TEXT`); } catch {}

// ── Limites ───────────────────────────────────────────────
const MAX_HIST        = 12;                   // mensagens recentes injetadas no prompt
const HARD_KEEP        = 40;                   // por conversa: poda além disso
const TTL_CONV_MS      = 30 * 24 * 60 * 60_000; // conversa sem uso por 30d → pode limpar

const MAX_HIST_GRUPO   = 40;                    // mensagens recentes do grupo injetadas no prompt
const HARD_KEEP_GRUPO  = 300;                   // por grupo: poda além disso
const TTL_GRUPO_MS     = 15 * 24 * 60 * 60_000; // log de grupo sem uso por 15d → pode limpar

// ── Prepared statements ───────────────────────────────────
const SQL = {
  perfilGet:   db.prepare("SELECT number, nome, apelido, estilo_json, total_msgs, primeiro_ts, ultimo_ts FROM ia_perfis WHERE number=?"),
  perfilUp:    db.prepare(`
    INSERT INTO ia_perfis(number, nome, estilo_json, total_msgs, primeiro_ts, ultimo_ts)
      VALUES(@number, @nome, @estilo_json, @total_msgs, @ts, @ts)
    ON CONFLICT(number) DO UPDATE SET
      nome        = COALESCE(excluded.nome, ia_perfis.nome),
      estilo_json = excluded.estilo_json,
      total_msgs  = ia_perfis.total_msgs + 1,
      ultimo_ts   = excluded.ultimo_ts
  `),

  apelidoSet:  db.prepare(`
    INSERT INTO ia_perfis(number, apelido, estilo_json, total_msgs, primeiro_ts, ultimo_ts)
      VALUES(@number, @apelido, '{}', 0, @ts, @ts)
    ON CONFLICT(number) DO UPDATE SET
      apelido   = excluded.apelido,
      ultimo_ts = excluded.ultimo_ts
  `),

  convGet:     db.prepare("SELECT id, cid, rid, rcid FROM ia_conversas WHERE number=? AND scope=?"),
  convNew:     db.prepare(`
    INSERT INTO ia_conversas(number, scope, cid, rid, rcid, criado_ts, ultimo_ts)
      VALUES(?,?,?,?,?,?,?)
  `),
  convTouch:   db.prepare("UPDATE ia_conversas SET ultimo_ts=? WHERE id=?"),
  convSetIds:  db.prepare("UPDATE ia_conversas SET cid=?, rid=?, rcid=?, ultimo_ts=? WHERE id=?"),
  convDel:     db.prepare("DELETE FROM ia_conversas WHERE number=? AND scope=?"),

  msgIns:      db.prepare("INSERT INTO ia_mensagens(conv_id, role, text, ts) VALUES(?,?,?,?)"),
  msgHist:     db.prepare(`
    SELECT role, text FROM ia_mensagens
      WHERE conv_id=? ORDER BY id DESC LIMIT ?
  `),
  msgPrune:    db.prepare(`
    DELETE FROM ia_mensagens
      WHERE conv_id=? AND id NOT IN (
        SELECT id FROM ia_mensagens WHERE conv_id=? ORDER BY id DESC LIMIT ?
      )
  `),
  convVelhas:  db.prepare("DELETE FROM ia_conversas WHERE ultimo_ts < ?"),

  grupoLogIns:   db.prepare(`
    INSERT INTO ia_grupo_log(scope, autor_number, autor_nome, role, text, ts)
      VALUES(?,?,?,?,?,?)
  `),
  grupoLogHist:  db.prepare(`
    SELECT autor_number, autor_nome, role, text, ts FROM ia_grupo_log
      WHERE scope=? ORDER BY id DESC LIMIT ?
  `),
  grupoLogPrune: db.prepare(`
    DELETE FROM ia_grupo_log
      WHERE scope=? AND id NOT IN (
        SELECT id FROM ia_grupo_log WHERE scope=? ORDER BY id DESC LIMIT ?
      )
  `),
  grupoLogVelhos: db.prepare("DELETE FROM ia_grupo_log WHERE ts < ?"),
};

// ── Helpers de scope ──────────────────────────────────────
// Garante que conversas no PV e conversas em grupos diferentes NUNCA se
// misturam. Em grupo, escopo é o jid do grupo. Em PV, é literalmente "pv".
function normalizarScope(scope) {
  if (!scope || typeof scope !== "string") return "pv";
  const s = scope.trim();
  if (!s) return "pv";
  if (s === "pv" || s === "PV") return "pv";
  return s; // jid do grupo
}

// ── Perfil ────────────────────────────────────────────────
function _parseEstilo(json) {
  try { return JSON.parse(json || "{}"); } catch { return {}; }
}

function getPerfil(number) {
  const row = SQL.perfilGet.get(String(number));
  if (!row) return null;
  return {
    number:      row.number,
    nome:        row.nome,
    apelido:     row.apelido || null,
    estilo:      _parseEstilo(row.estilo_json),
    total_msgs:  row.total_msgs,
    primeiro_ts: row.primeiro_ts,
    ultimo_ts:   row.ultimo_ts,
  };
}

// ── Apelido (nome que o usuário pediu pra ser chamado) ───────
function getApelido(number) {
  return getPerfil(number)?.apelido || null;
}

function salvarApelido(number, apelido) {
  const num = String(number);
  const nome = String(apelido || "").trim();
  if (!num || !nome) return;
  SQL.apelidoSet.run({ number: num, apelido: nome, ts: Date.now() });
}

// Detecta se o usuário pediu pra ser chamado por outro nome/apelido,
// tipo "me chama de Fofinho", "pode me chamar de Duda", "meu nome é Ana".
// Heurística leve (regex), sem gastar chamada de IA só pra isso.
const RE_APELIDO = /\b(?:me\s+chame?\s+de|pode(?:m)?\s+me\s+chamar\s+de|meu\s+nome\s+[ée]|pod[ei]\s+me\s+chamar\s+de)\s+([A-Za-zÀ-ÿ]{2,20})\b/i;
const APELIDO_BLACKLIST = new Set([
  "eu", "voce", "você", "ela", "ele", "aqui", "dono", "admin", "bot", "rayssa",
]);

function detectarApelido(texto = "") {
  const m = String(texto).match(RE_APELIDO);
  if (!m) return null;
  const bruto = m[1].trim();
  if (APELIDO_BLACKLIST.has(bruto.toLowerCase())) return null;
  return bruto.charAt(0).toUpperCase() + bruto.slice(1).toLowerCase();
}

// Aprende incrementalmente o jeito de falar do usuário a partir da
// mensagem dele. Heurísticas leves — nada de IA pra detectar IA.
function aprenderEstilo(number, textoUser, nome) {
  const num = String(number);
  const txt = String(textoUser || "");
  if (!txt) return;

  const atual = getPerfil(num)?.estilo || {};
  const len   = txt.length;

  // Sinais
  const temEmoji   = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(txt);
  const ehRisada   = /\b(k{2,}|rs{1,}|kkk+|hahaha+|lol)\b/i.test(txt);
  const xingou     = /\b(porra|caralho|krl|kct|merda|fdp)\b/i.test(txt);
  const formal     = /\b(senhor|senhora|por gentileza|poderia|gostaria)\b/i.test(txt);
  const impaciente = /\b(fala logo|responde|anda logo|cad[eê])\b/i.test(txt);
  const curto      = len <= 25;
  const longo      = len > 140;

  // Médias móveis simples (peso 0.2 na nova observação)
  const blend = (oldV, newV) => {
    const o = typeof oldV === "number" ? oldV : 0;
    return +(o * 0.8 + newV * 0.2).toFixed(3);
  };

  const novo = {
    ...atual,
    // tom informal/formal: 1 = informal, 0 = formal
    informalidade:  blend(atual.informalidade, formal ? 0 : 1),
    // gosta de emoji?
    usa_emoji:      blend(atual.usa_emoji, temEmoji ? 1 : 0),
    // ri muito? (kkk, rsrs)
    riso:           blend(atual.riso, ehRisada ? 1 : 0),
    // xinga / fala palavrão? (responder no mesmo nível, sem moralismo)
    pesado:         blend(atual.pesado, xingou ? 1 : 0),
    // costuma escrever curto ou comprido?
    msg_curta:      blend(atual.msg_curta, curto ? 1 : 0),
    msg_longa:      blend(atual.msg_longa, longo ? 1 : 0),
    // impaciência detectada → responder mais direto
    impaciente:     impaciente ? 1 : blend(atual.impaciente, 0),
    // tamanho médio
    len_medio:      Math.round((atual.len_medio || len) * 0.7 + len * 0.3),
  };

  const agora = Date.now();
  const existente = SQL.perfilGet.get(num);
  SQL.perfilUp.run({
    number:      num,
    nome:        nome || existente?.nome || null,
    estilo_json: JSON.stringify(novo),
    total_msgs:  existente ? existente.total_msgs : 0,
    ts:          agora,
  });
}

// Resume o perfil em texto curto pra injetar no system prompt.
// Mantemos só sinais úteis e em PT-BR — a IA usa isso pra adaptar tom.
function resumirPerfilTexto(number) {
  const p = getPerfil(number);
  if (!p) return "";
  const e = p.estilo || {};
  const sinais = [];

  if (e.informalidade != null) {
    if (e.informalidade > 0.7)       sinais.push("fala informal");
    else if (e.informalidade < 0.3)  sinais.push("fala mais formal");
  }
  if (e.usa_emoji != null && e.usa_emoji > 0.5)  sinais.push("usa emoji");
  if (e.usa_emoji != null && e.usa_emoji < 0.15) sinais.push("não usa emoji");
  if (e.riso     > 0.5) sinais.push("ri muito (kkk/rsrs)");
  if (e.pesado   > 0.5) sinais.push("fala pesado/palavrão (responda no mesmo nível, sem moralismo)");
  if (e.msg_curta > 0.6 && (!e.msg_longa || e.msg_longa < 0.3)) sinais.push("escreve curto");
  if (e.msg_longa > 0.5) sinais.push("às vezes escreve longo");
  if (e.impaciente === 1) sinais.push("demonstrou impaciência agora — responda direto, sem encheção");
  if (typeof e.len_medio === "number") sinais.push(`tamanho médio de msg ≈ ${e.len_medio} chars`);

  const nome = p.nome ? ` (${p.nome})` : "";
  const total = p.total_msgs ? `${p.total_msgs} interações anteriores` : "primeira interação registrada";
  const corpo = sinais.length ? sinais.join("; ") : "sem padrão claro ainda";

  return `[PERFIL DO USUÁRIO ${number}${nome}]\n• ${total}\n• Estilo observado: ${corpo}\n[/PERFIL]`;
}

// ── Conversa ──────────────────────────────────────────────
function _ensureConversa(number, scope) {
  const num = String(number);
  const sc  = normalizarScope(scope);
  let row = SQL.convGet.get(num, sc);
  if (row) return { id: row.id, cid: row.cid, rid: row.rid, rcid: row.rcid, scope: sc, number: num };
  const agora = Date.now();
  const info  = SQL.convNew.run(num, sc, null, null, null, agora, agora);
  return { id: info.lastInsertRowid, cid: null, rid: null, rcid: null, scope: sc, number: num };
}

function getConversa(number, scope) {
  return _ensureConversa(number, scope);
}

function setConversaIds(number, scope, ids) {
  const conv = _ensureConversa(number, scope);
  const cid  = ids?.cid  ?? conv.cid  ?? null;
  const rid  = ids?.rid  ?? conv.rid  ?? null;
  const rcid = ids?.rcid ?? conv.rcid ?? null;
  SQL.convSetIds.run(cid, rid, rcid, Date.now(), conv.id);
  return { ...conv, cid, rid, rcid };
}

function clearConversa(number, scope) {
  SQL.convDel.run(String(number), normalizarScope(scope));
}

function addMensagem(number, scope, role, text) {
  if (!text) return;
  const conv = _ensureConversa(number, scope);
  SQL.msgIns.run(conv.id, role === "assistant" ? "assistant" : "user", String(text).slice(0, 4000), Date.now());
  SQL.convTouch.run(Date.now(), conv.id);
  // Poda dura — não deixa crescer sem fim
  SQL.msgPrune.run(conv.id, conv.id, HARD_KEEP);
}

// Histórico recente em ordem cronológica (mais antigo → mais novo)
function getHistorico(number, scope, limit = MAX_HIST) {
  const conv = SQL.convGet.get(String(number), normalizarScope(scope));
  if (!conv) return [];
  const rows = SQL.msgHist.all(conv.id, Math.max(1, Math.min(limit, HARD_KEEP)));
  return rows.reverse(); // chronological
}

// ── Log geral do GRUPO (contexto compartilhado) ──────────────
// Guarda toda mensagem de texto trocada no grupo — não só as
// direcionadas à IA — pra ela "ouvir" a conversa geral e responder
// com base no que qualquer membro falou, não só quem perguntou.
function addMensagemGrupo(scope, autorNumber, autorNome, texto, role = "user") {
  const sc = normalizarScope(scope);
  if (sc === "pv" || !texto) return; // log de grupo não existe em PV
  SQL.grupoLogIns.run(
    sc,
    String(autorNumber || ""),
    autorNome || null,
    role === "assistant" ? "assistant" : "user",
    String(texto).slice(0, 2000),
    Date.now(),
  );
  SQL.grupoLogPrune.run(sc, sc, HARD_KEEP_GRUPO);
}

// Histórico do grupo em ordem cronológica (mais antigo → mais novo)
function getHistoricoGrupo(scope, limit = MAX_HIST_GRUPO) {
  const sc = normalizarScope(scope);
  if (sc === "pv") return [];
  const rows = SQL.grupoLogHist.all(sc, Math.max(1, Math.min(limit, HARD_KEEP_GRUPO)));
  return rows.reverse(); // chronological
}

// ── Limpeza periódica ────────────────────────────────────
(function agendarLimpezaIA() {
  const _clean = () => {
    try {
      const limite = Date.now() - TTL_CONV_MS;
      const r = SQL.convVelhas.run(limite);
      if (r.changes) logger.info?.(`[IA_MEM] Limpou ${r.changes} conversas antigas (>30d sem uso).`);

      const limiteGrupo = Date.now() - TTL_GRUPO_MS;
      const rg = SQL.grupoLogVelhos.run(limiteGrupo);
      if (rg.changes) logger.info?.(`[IA_MEM] Limpou ${rg.changes} mensagens antigas do log de grupo (>15d).`);
    } catch (e) {
      logger.warn?.(`[IA_MEM] Falha na limpeza: ${e.message}`);
    }
  };
  setInterval(_clean, 6 * 60 * 60_000).unref?.();
})();

export {
  // perfil
  getPerfil, aprenderEstilo, resumirPerfilTexto,
  // apelido
  getApelido, salvarApelido, detectarApelido,
  // conversa
  getConversa, setConversaIds, clearConversa,
  // mensagens
  addMensagem, getHistorico,
  // log geral do grupo
  addMensagemGrupo, getHistoricoGrupo,
  // utils
  normalizarScope,
  MAX_HIST,
};
