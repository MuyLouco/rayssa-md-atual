import { db } from "../banco/db.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — sistemas/foguinho.js                     \\
//   Lembrete diário para manter os foguinhos do TikTok     \\
//   acesos. Cada grupo configura seus próprios horários.   \\
//   • horários por grupo (HH:MM, fuso America/Sao_Paulo)   \\
//   • máx. 5 horários por grupo                            \\
//   • anti-spam: pula envio se grupo teve atividade        \\
//     recente (janela em minutos)                          \\
// ════════════════════════════════════════════════════════ \\


db.exec(`
  CREATE TABLE IF NOT EXISTS foguinho (
    group_jid TEXT PRIMARY KEY
  );
  CREATE TABLE IF NOT EXISTS foguinho_horarios (
    group_jid TEXT NOT NULL,
    hora      INTEGER NOT NULL CHECK (hora BETWEEN 0 AND 23),
    minuto    INTEGER NOT NULL CHECK (minuto BETWEEN 0 AND 59),
    PRIMARY KEY (group_jid, hora, minuto)
  );
  CREATE TABLE IF NOT EXISTS foguinho_log (
    group_jid TEXT NOT NULL,
    sent_at   TEXT NOT NULL,  -- 'YYYY-MM-DD HH:MM'
    PRIMARY KEY (group_jid, sent_at)
  );
`);

const S = {
  on:        db.prepare(`INSERT OR IGNORE INTO foguinho(group_jid) VALUES(?)`),
  off:       db.prepare(`DELETE FROM foguinho WHERE group_jid=?`),
  list:      db.prepare(`SELECT group_jid FROM foguinho`),
  has:       db.prepare(`SELECT 1 FROM foguinho WHERE group_jid=?`),

  addHora:   db.prepare(`INSERT OR IGNORE INTO foguinho_horarios(group_jid,hora,minuto) VALUES(?,?,?)`),
  delHora:   db.prepare(`DELETE FROM foguinho_horarios WHERE group_jid=? AND hora=? AND minuto=?`),
  delAllHr:  db.prepare(`DELETE FROM foguinho_horarios WHERE group_jid=?`),
  listHora:  db.prepare(`SELECT hora,minuto FROM foguinho_horarios WHERE group_jid=? ORDER BY hora,minuto`),
  countHora: db.prepare(`SELECT COUNT(*) c FROM foguinho_horarios WHERE group_jid=?`),
  hasHora:   db.prepare(`SELECT 1 FROM foguinho_horarios WHERE group_jid=? AND hora=? AND minuto=?`),
  // listagem global p/ scheduler: só grupos ATIVOS
  todosHor:  db.prepare(`
    SELECT h.group_jid, h.hora, h.minuto
      FROM foguinho_horarios h
      JOIN foguinho f ON f.group_jid = h.group_jid
  `),

  hasLog:    db.prepare(`SELECT 1 FROM foguinho_log WHERE group_jid=? AND sent_at=?`),
  addLog:    db.prepare(`INSERT OR IGNORE INTO foguinho_log(group_jid,sent_at) VALUES(?,?)`),
};

// ─── CONSTANTES ┣━━━━━━━━━━━━━━ \\
const HORARIOS_PADRAO = [[9,0],[16,0],[21,0]];
const MAX_HORARIOS    = 5;
// se o grupo trocou mensagem nos últimos N minutos, não envia o lembrete
const JANELA_ATIVIDADE_MIN = 30;

const MENSAGENS = [
  "🔥 Não deixem o foguinho apagar 👀",
  "💬 Bora manter os foguinhos vivos hoje 🔥",
  "🔥 Hora de mandar mensagem pro povo do TikTok 😼",
  "🩷 Lembrete amistoso: foguinho do TikTok não acende sozinho 🔥",
  "👀 Quem tá deixando o foguinho apagar? Manda um oi 🔥",
];

// ─── ATIVIDADE EM MEMÓRIA (anti-spam) ┣━━━━━━━━━━━━━━ \\
// Map<group_jid, lastTsMs>. Atualizado por pingAtividade()
// que é chamado pelo corePipeline a cada msg de grupo.
const _atividade = new Map();

function pingAtividade(jid) {
  if (!jid || !jid.endsWith("@g.us")) return;
  _atividade.set(jid, Date.now());
}
function ativoRecentemente(jid, janelaMin = JANELA_ATIVIDADE_MIN) {
  const ts = _atividade.get(jid);
  if (!ts) return false;
  return (Date.now() - ts) < janelaMin * 60 * 1000;
}

// ─── ATIVAÇÃO / DESATIVAÇÃO ┣━━━━━━━━━━━━━━ \\
function ativar(jid) {
  S.on.run(jid);
  if (S.countHora.get(jid).c === 0) {
    for (const [h,m] of HORARIOS_PADRAO) S.addHora.run(jid, h, m);
  }
}
function desativar(jid) {
  S.off.run(jid);
  // mantemos os horários — voltam ao reativar.
}
function ehAtivo(jid)  { return !!S.has.get(jid); }
function ativos()      { return S.list.all().map(r => r.group_jid); }

// ─── HORÁRIOS ┣━━━━━━━━━━━━━━ \\
function fmtHora(h, m) {
  return `${String(h).padStart(2,"0")}:${String(m).padStart(2,"0")}`;
}
function parseHora(str) {
  const m = String(str || "").trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const h = parseInt(m[1],10), mi = parseInt(m[2],10);
  if (h<0||h>23||mi<0||mi>59) return null;
  return [h, mi];
}
function listarHorarios(jid) {
  return S.listHora.all(jid).map(r => fmtHora(r.hora, r.minuto));
}
function adicionarHorario(jid, str) {
  const p = parseHora(str);
  if (!p) return { ok:false, erro:"formato" };
  if (S.countHora.get(jid).c >= MAX_HORARIOS) return { ok:false, erro:"limite", limite: MAX_HORARIOS };
  if (S.hasHora.get(jid, p[0], p[1])) return { ok:false, erro:"duplicado", hora: fmtHora(...p) };
  S.addHora.run(jid, p[0], p[1]);
  return { ok:true, hora: fmtHora(...p) };
}
function removerHorario(jid, str) {
  const p = parseHora(str);
  if (!p) return { ok:false, erro:"formato" };
  const r = S.delHora.run(jid, p[0], p[1]);
  if (r.changes === 0) return { ok:false, erro:"inexistente", hora: fmtHora(...p) };
  return { ok:true, hora: fmtHora(...p) };
}

// ─── DISPARO (consumido pelo scheduler) ┣━━━━━━━━━━━━━━ \\
function horariosAtivosPorMinuto(hora, minuto) {
  // Devolve a lista de grupos cujo horário casa AGORA (hora:minuto).
  return S.todosHor.all()
    .filter(r => r.hora === hora && r.minuto === minuto)
    .map(r => r.group_jid);
}
function jaEnviou(jid, key) { return !!S.hasLog.get(jid, key); }
function marcar(jid, key)   { S.addLog.run(jid, key); }

export {
  // estado
  ativar, desativar, ativos, ehAtivo,
  // horários
  HORARIOS_PADRAO, MAX_HORARIOS,
  listarHorarios, adicionarHorario, removerHorario,
  horariosAtivosPorMinuto, fmtHora,
  // anti-spam
  pingAtividade, ativoRecentemente, JANELA_ATIVIDADE_MIN,
  // mensagens
  MENSAGENS,
  // log
  jaEnviou, marcar,
};
