import { db } from "../banco/db.js";

// NOFAP SETEMBRO 2026 — horário de Brasília (UTC-03:00)
export const NOFAP_START_AT = Date.parse("2026-09-01T00:00:00-03:00");
export const NOFAP_END_AT   = Date.parse("2026-10-01T00:00:00-03:00");

// 30 patentes: uma evolução possível a cada dia completo da run.
// Dia 0 = Recruta; dia 29+ = Monge Supremo.
const PATENTES = [
  { dias: 0,  nome: "Recruta", emoji: "🔰" },
  { dias: 1,  nome: "Soldado", emoji: "🪖" },
  { dias: 2,  nome: "Soldado de 1ª Classe", emoji: "🪖" },
  { dias: 3,  nome: "Cabo", emoji: "🎗️" },
  { dias: 4,  nome: "Terceiro Sargento", emoji: "🥉" },
  { dias: 5,  nome: "Segundo Sargento", emoji: "🥈" },
  { dias: 6,  nome: "Primeiro Sargento", emoji: "🥇" },
  { dias: 7,  nome: "Subtenente", emoji: "⚜️" },
  { dias: 8,  nome: "Aspirante a Oficial", emoji: "⚜️⚜️" },
  { dias: 9,  nome: "Segundo Tenente", emoji: "🎖️" },
  { dias: 10, nome: "Primeiro Tenente", emoji: "🎖️" },
  { dias: 11, nome: "Capitão", emoji: "🎖️🎖️" },
  { dias: 12, nome: "Major", emoji: "🎖️🎖️🎖️" },
  { dias: 13, nome: "Tenente-Coronel", emoji: "⭐" },
  { dias: 14, nome: "Coronel", emoji: "⭐⭐" },
  { dias: 15, nome: "General de Brigada", emoji: "⭐⭐⭐" },
  { dias: 16, nome: "General de Divisão", emoji: "⭐⭐⭐⭐" },
  { dias: 17, nome: "General de Exército", emoji: "⭐⭐⭐⭐⭐" },
  { dias: 18, nome: "Marechal", emoji: "🏅" },
  { dias: 19, nome: "Comandante", emoji: "👑" },
  { dias: 20, nome: "Comandante-Geral", emoji: "👑" },
  { dias: 21, nome: "Alto Comandante", emoji: "👑👑" },
  { dias: 22, nome: "Comandante Supremo", emoji: "👑👑" },
  { dias: 23, nome: "Líder Supremo", emoji: "🔥" },
  { dias: 24, nome: "Elite", emoji: "💎" },
  { dias: 25, nome: "Veterano", emoji: "🏆" },
  { dias: 26, nome: "Lenda", emoji: "🔥🏆" },
  { dias: 27, nome: "Mestre", emoji: "🏆👑" },
  { dias: 28, nome: "Grão-Mestre", emoji: "👑👑" },
  { dias: 29, nome: "Monge Supremo", emoji: "♾️" },
];

db.exec(`
  CREATE TABLE IF NOT EXISTS nofap_setembro_2026 (
    number        TEXT PRIMARY KEY,
    nome          TEXT,
    registered_at INTEGER NOT NULL,
    start_at      INTEGER NOT NULL,
    end_at        INTEGER NOT NULL,
    status        TEXT NOT NULL DEFAULT 'scheduled',
    lost_at       INTEGER,
    final_seconds INTEGER,
    updated_at    INTEGER NOT NULL,
    group_jid     TEXT
  );
  CREATE INDEX IF NOT EXISTS idx_nofap_status ON nofap_setembro_2026(status);
`);

// Migração segura para quem já estava usando a versão anterior.
try { db.exec("ALTER TABLE nofap_setembro_2026 ADD COLUMN group_jid TEXT"); } catch {}
try { db.exec("CREATE INDEX IF NOT EXISTS idx_nofap_group ON nofap_setembro_2026(group_jid)"); } catch {}

const qGet = db.prepare("SELECT * FROM nofap_setembro_2026 WHERE number=?");
const qInsert = db.prepare(`
  INSERT INTO nofap_setembro_2026
    (number,nome,registered_at,start_at,end_at,status,lost_at,final_seconds,updated_at,group_jid)
  VALUES (@number,@nome,@registered_at,@start_at,@end_at,'scheduled',NULL,NULL,@updated_at,@group_jid)
`);
const qNome = db.prepare("UPDATE nofap_setembro_2026 SET nome=?, updated_at=? WHERE number=?");
const qGrupoSeVazio = db.prepare(`
  UPDATE nofap_setembro_2026
  SET group_jid=?, updated_at=?
  WHERE number=? AND (group_jid IS NULL OR group_jid='')
`);
const qStatus = db.prepare("UPDATE nofap_setembro_2026 SET status=?, updated_at=? WHERE number=?");
const qLost = db.prepare(`
  UPDATE nofap_setembro_2026
  SET status='lost', lost_at=?, final_seconds=?, updated_at=?
  WHERE number=? AND status IN ('scheduled','active')
`);
const qGrupo = db.prepare(`
  SELECT * FROM nofap_setembro_2026
  WHERE group_jid=? AND status IN ('scheduled','active','completed')
`);
const qTodosRanking = db.prepare(`
  SELECT * FROM nofap_setembro_2026
  WHERE status IN ('scheduled','active','completed')
`);

export function patentePorSegundos(segundos = 0) {
  const dias = Math.max(0, Math.floor(Number(segundos || 0) / 86400));
  let atual = PATENTES[0];
  for (const p of PATENTES) if (dias >= p.dias) atual = p;
  const idx = PATENTES.indexOf(atual);
  return { ...atual, proxima: PATENTES[idx + 1] || null, dias };
}

export function formatarSequencia(segundos = 0) {
  const dias = Math.max(0, Math.floor(Number(segundos || 0) / 86400));
  return `${dias} dia${dias === 1 ? "" : "s"}`;
}

export function sincronizarNofap(row, now = Date.now()) {
  if (!row) return null;
  let status = row.status;
  if (status === "scheduled" && now >= row.start_at && now < row.end_at) status = "active";
  if ((status === "scheduled" || status === "active") && now >= row.end_at) status = "completed";
  if (status !== row.status) {
    qStatus.run(status, now, row.number);
    row = { ...row, status, updated_at: now };
  }
  return row;
}

export function getNofap(number, now = Date.now()) {
  return sincronizarNofap(qGet.get(String(number)), now);
}

export function vincularGrupoNofap(number, groupJid, now = Date.now()) {
  if (!groupJid) return getNofap(number, now);
  qGrupoSeVazio.run(String(groupJid), now, String(number));
  return getNofap(number, now);
}

export function iniciarNofap(number, nome, groupJid = null, now = Date.now()) {
  const num = String(number || "").replace(/\D/g, "");
  if (!num) return { ok: false, code: "invalid" };

  const existente = getNofap(num, now);
  if (existente) {
    if (nome && nome !== existente.nome) qNome.run(String(nome).slice(0, 80), now, num);
    if (groupJid) qGrupoSeVazio.run(String(groupJid), now, num);
    return { ok: false, code: "exists", row: getNofap(num, now) };
  }
  if (now >= NOFAP_END_AT) return { ok: false, code: "closed" };

  const startAt = Math.max(now, NOFAP_START_AT);
  qInsert.run({
    number: num,
    nome: String(nome || "Participante").slice(0, 80),
    registered_at: now,
    start_at: startAt,
    end_at: NOFAP_END_AT,
    updated_at: now,
    group_jid: groupJid ? String(groupJid) : null
  });
  return { ok: true, row: getNofap(num, now) };
}

export function perderNofap(number, now = Date.now()) {
  const row = getNofap(number, now);
  if (!row) return { ok: false, code: "not_registered" };
  if (row.status === "lost") return { ok: false, code: "already_lost", row };
  if (row.status === "completed") return { ok: false, code: "completed", row };
  if (now < row.start_at) return { ok: false, code: "not_started", row };

  const fim = Math.min(now, row.end_at);
  const segundos = Math.max(0, Math.floor((fim - row.start_at) / 1000));
  qLost.run(now, segundos, now, String(number));
  return { ok: true, row: getNofap(number, now) };
}

export function segundosDaRun(row, now = Date.now()) {
  if (!row) return 0;
  if (row.status === "lost") return Math.max(0, Number(row.final_seconds || 0));
  if (now <= row.start_at) return 0;
  const fim = row.status === "completed" ? row.end_at : Math.min(now, row.end_at);
  return Math.max(0, Math.floor((fim - row.start_at) / 1000));
}

export function rankingNofapGrupo(groupJid, limite = 5, now = Date.now()) {
  if (!groupJid) return [];
  const max = Math.min(50, Math.max(1, Number.parseInt(limite, 10) || 5));
  return qGrupo.all(String(groupJid))
    .map(row => sincronizarNofap(row, now))
    .map(row => {
      const segundos = segundosDaRun(row, now);
      return { ...row, segundos, patente: patentePorSegundos(segundos) };
    })
    .sort((a, b) => b.segundos - a.segundos || a.registered_at - b.registered_at)
    .slice(0, max);
}

export function rankingNofapPorNumeros(numeros = [], limite = 5, now = Date.now()) {
  const permitidos = new Set(
    (Array.isArray(numeros) ? numeros : [])
      .map(n => String(n || "").replace(/\D/g, ""))
      .filter(Boolean)
  );
  if (!permitidos.size) return [];

  const max = Math.min(50, Math.max(1, Number.parseInt(limite, 10) || 5));
  return qTodosRanking.all()
    .map(row => sincronizarNofap(row, now))
    .filter(row => permitidos.has(String(row.number || "").replace(/\D/g, "")))
    .map(row => {
      const segundos = segundosDaRun(row, now);
      return { ...row, segundos, patente: patentePorSegundos(segundos) };
    })
    .sort((a, b) => b.segundos - a.segundos || a.registered_at - b.registered_at)
    .slice(0, max);
}

export function tempoAteInicio(now = Date.now()) {
  return Math.max(0, Math.floor((NOFAP_START_AT - now) / 1000));
}

export function listaPatentes() {
  return PATENTES.map(p => ({ ...p }));
}
