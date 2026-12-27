import { db } from "../banco/db.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — sistemas/aniversario.js  v2.0            \\
//   • Cadastro global / remoção / consulta de aniversários \\
//   • Tabela por grupo (aniversario_gp) + global          \\
//   • Auto-sync: pessoa entra no grupo → já cai na lista  \\
//   • Anti-spam: 1 envio por (numero, grupo, dia)         \\
//   • Tema do grupo: nome original + dia ativo            \\
// ════════════════════════════════════════════════════════ \\



db.exec(`
  CREATE TABLE IF NOT EXISTS aniversarios (
    number     TEXT PRIMARY KEY,
    dia        INTEGER NOT NULL,
    mes        INTEGER NOT NULL,
    updated_at INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS aniversario_grupos (
    group_jid TEXT PRIMARY KEY
  );
  CREATE TABLE IF NOT EXISTS aniversario_gp (
    number    TEXT NOT NULL,
    group_jid TEXT NOT NULL,
    PRIMARY KEY (number, group_jid)
  );
  CREATE TABLE IF NOT EXISTS aniversario_log (
    number TEXT NOT NULL,
    group_jid TEXT NOT NULL,
    sent_on TEXT NOT NULL,
    PRIMARY KEY (number, group_jid, sent_on)
  );
  CREATE TABLE IF NOT EXISTS aniversario_tema (
    group_jid     TEXT PRIMARY KEY,
    nome_original TEXT NOT NULL,
    ymd_ativo     TEXT NOT NULL
  );
  CREATE TABLE IF NOT EXISTS aniversario_teste (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    group_jid TEXT NOT NULL,
    tipo      TEXT NOT NULL DEFAULT 'start',
    due_at    INTEGER NOT NULL,
    ymd       TEXT,
    criado_em INTEGER NOT NULL DEFAULT 0,
    obs       TEXT
  );
  CREATE TABLE IF NOT EXISTS aniversario_teste_tema (
    event_key    TEXT PRIMARY KEY,
    group_jid    TEXT NOT NULL,
    nome_original TEXT NOT NULL,
    criado_em    INTEGER NOT NULL DEFAULT 0
  );
`);

// Colunas legadas
try { db.exec(`ALTER TABLE aniversarios ADD COLUMN updated_at INTEGER NOT NULL DEFAULT 0`); } catch {}

const S = {
  // ── Global ──
  set:        db.prepare(`INSERT INTO aniversarios(number,dia,mes,updated_at) VALUES(?,?,?,?)
                          ON CONFLICT(number) DO UPDATE SET dia=excluded.dia, mes=excluded.mes, updated_at=excluded.updated_at`),
  get:        db.prepare(`SELECT number,dia,mes FROM aniversarios WHERE number=?`),
  del:        db.prepare(`DELETE FROM aniversarios WHERE number=?`),
  todos:      db.prepare(`SELECT number,dia,mes FROM aniversarios`),

  // ── Por grupo (tabela aniversario_gp) ──
  addGpEntry: db.prepare(`INSERT OR IGNORE INTO aniversario_gp(number,group_jid) VALUES(?,?)`),
  delGpEntry: db.prepare(`DELETE FROM aniversario_gp WHERE number=? AND group_jid=?`),
  delGpAll:   db.prepare(`DELETE FROM aniversario_gp WHERE number=?`),
  listGpNums: db.prepare(`SELECT number FROM aniversario_gp WHERE group_jid=?`),
  listGpMems: db.prepare(`SELECT group_jid FROM aniversario_gp WHERE number=?`),

  // ── Grupos com sistema ativo ──
  addGrp:     db.prepare(`INSERT OR IGNORE INTO aniversario_grupos(group_jid) VALUES(?)`),
  rmGrp:      db.prepare(`DELETE FROM aniversario_grupos WHERE group_jid=?`),
  listGrp:    db.prepare(`SELECT group_jid FROM aniversario_grupos`),
  isGrpAtivo: db.prepare(`SELECT 1 FROM aniversario_grupos WHERE group_jid=?`),

  // ── Log de envio ──
  hasLog:     db.prepare(`SELECT 1 FROM aniversario_log WHERE number=? AND group_jid=? AND sent_on=?`),
  addLog:     db.prepare(`INSERT OR IGNORE INTO aniversario_log(number,group_jid,sent_on) VALUES(?,?,?)`),

  // ── Tema ──
  setTema:    db.prepare(`INSERT INTO aniversario_tema(group_jid,nome_original,ymd_ativo) VALUES(?,?,?)
                          ON CONFLICT(group_jid) DO UPDATE SET nome_original=excluded.nome_original, ymd_ativo=excluded.ymd_ativo`),
  getTema:    db.prepare(`SELECT group_jid,nome_original,ymd_ativo FROM aniversario_tema WHERE group_jid=?`),
  rmTema:     db.prepare(`DELETE FROM aniversario_tema WHERE group_jid=?`),
  listTemas:  db.prepare(`SELECT group_jid,nome_original,ymd_ativo FROM aniversario_tema`),

  // ── Testes agendados pelo !paineldono ──
  addTeste:   db.prepare(`INSERT INTO aniversario_teste(group_jid,tipo,due_at,ymd,criado_em,obs) VALUES(?,?,?,?,?,?)`),
  listTeste:  db.prepare(`SELECT id,group_jid,tipo,due_at,ymd,criado_em,obs FROM aniversario_teste ORDER BY due_at ASC`),
  dueTeste:   db.prepare(`SELECT id,group_jid,tipo,due_at,ymd,criado_em,obs FROM aniversario_teste WHERE due_at<=? ORDER BY due_at ASC`),
  delTeste:   db.prepare(`DELETE FROM aniversario_teste WHERE id=?`),
  clearTeste: db.prepare(`DELETE FROM aniversario_teste`),

  // Tema original de cada evento #niverteste (isolado do aniversário real)
  setTesteTema: db.prepare(`INSERT INTO aniversario_teste_tema(event_key,group_jid,nome_original,criado_em)
                            VALUES(?,?,?,?)
                            ON CONFLICT(event_key) DO UPDATE SET group_jid=excluded.group_jid,
                            nome_original=excluded.nome_original, criado_em=excluded.criado_em`),
  getTesteTema: db.prepare(`SELECT event_key,group_jid,nome_original,criado_em
                            FROM aniversario_teste_tema WHERE event_key=?`),
  delTesteTema: db.prepare(`DELETE FROM aniversario_teste_tema WHERE event_key=?`),
};

// ─── Cadastro Global ┣━━━━━━━━━━━━━━
function setAniversario(num, dia, mes) { S.set.run(num, dia, mes, Date.now()); }
function getAniversario(num)           { return S.get.get(num) || null; }
function removerAniversario(num)       { return S.del.run(num).changes > 0; }
function todosAniversarios()           { return S.todos.all(); }

// ─── Tabela por grupo (aniversario_gp) ┣━━━━━━━━━━━━━━
// Adiciona número a um grupo específico (sem salvar global)
function addAniversarioGp(num, groupJid) { S.addGpEntry.run(num, groupJid); }
// Remove número só daquele grupo
function delAniversarioGp(num, groupJid) { return S.delGpEntry.run(num, groupJid).changes > 0; }
// Remove número de todos os grupos (usado com remoção global)
function delAniversarioGpAll(num)        { S.delGpAll.run(num); }
// Lista números cadastrados num grupo
function getAniversariosDoGrupo(groupJid) { return S.listGpNums.all(groupJid).map(r => r.number); }
// Grupos em que o número está
function getGruposDoNumero(num)           { return S.listGpMems.all(num).map(r => r.group_jid); }

// ─── Query aniversariantes do dia em um grupo ┣━━━━━━━━━━━━━━
// Cruza aniversario_gp com aniversarios para obter dia+mes
function getAniversariantes(groupJid, ymd) {
  const nums = getAniversariosDoGrupo(groupJid);
  if (!nums.length) return [];
  // Parse dia/mes do ymd (YYYY-MM-DD)
  const [, mm, dd] = ymd.split("-").map(Number);
  return nums
    .map(n => S.get.get(n))
    .filter(r => r && r.dia === dd && r.mes === mm);
}

// ─── Grupo (avisos on/off) ┣━━━━━━━━━━━━━━
function ativarGrupo(jid)    { S.addGrp.run(jid); }
function desativarGrupo(jid) { S.rmGrp.run(jid); }
function gruposAtivos()      { return S.listGrp.all().map(r => r.group_jid); }
function grupoAtivo(jid)     { return !!S.isGrpAtivo.get(jid); }

// ─── Sync global→grupo: quando pessoa entra em grupo ┣━━━━━━━━━━━━━━
// Se a pessoa já tem aniversário global E o grupo tem sistema ativo → adiciona na tabela do grupo
function syncEntradaGrupo(num, groupJid) {
  if (!grupoAtivo(groupJid)) return;
  const a = getAniversario(num);
  if (!a) return;
  addAniversarioGp(num, groupJid);
}

// ─── Sync: quando pessoa SAI do grupo → remove da lista do grupo, mantém global ┣━━━━━━━━━━━━━━
function syncSaidaGrupo(num, groupJid) {
  delAniversarioGp(num, groupJid);
}

// ─── Log de envio (anti-duplicata) ┣━━━━━━━━━━━━━━
function jaEnviou(num, jid, ymd)      { return !!S.hasLog.get(num, jid, ymd); }
function marcarEnviado(num, jid, ymd) { S.addLog.run(num, jid, ymd); }

// ─── Tema do grupo (nome original + dia ativo) ┣━━━━━━━━━━━━━━
function salvarTema(jid, nomeOriginal, ymd) { S.setTema.run(jid, nomeOriginal, ymd); }
function getTema(jid)                       { return S.getTema.get(jid) || null; }
function limparTema(jid)                    { S.rmTema.run(jid); }
function listarTemas()                      { return S.listTemas.all(); }

// ─── Testes/agendamentos manuais do aniversário ┣━━━━━━━━━━━━━━
function agendarTesteAniversario(groupJid, tipo, dueAt, ymd = null, obs = "") {
  const t = String(tipo || "start").toLowerCase() === "end" ? "end" : "start";
  S.addTeste.run(groupJid, t, Number(dueAt), ymd, Date.now(), String(obs || ""));
  return true;
}
function listarTestesAniversario() { return S.listTeste.all(); }
function testesAniversarioVencidos(now = Date.now()) { return S.dueTeste.all(Number(now)); }
function removerTesteAniversario(id) { return S.delTeste.run(Number(id)).changes > 0; }
function limparTestesAniversario() { return S.clearTeste.run().changes; }

function salvarTemaTesteAniversario(eventKey, groupJid, nomeOriginal) {
  S.setTesteTema.run(String(eventKey), String(groupJid), String(nomeOriginal || ""), Date.now());
}
function getTemaTesteAniversario(eventKey) {
  return S.getTesteTema.get(String(eventKey)) || null;
}
function limparTemaTesteAniversario(eventKey) {
  return S.delTesteTema.run(String(eventKey)).changes > 0;
}

// ─── Validação ┣━━━━━━━━━━━━━━
const DIAS_NO_MES = [31,29,31,30,31,30,31,31,30,31,30,31];
function validarData(dia, mes) {
  if (!Number.isInteger(dia) || !Number.isInteger(mes)) return false;
  if (mes < 1 || mes > 12) return false;
  if (dia < 1 || dia > DIAS_NO_MES[mes - 1]) return false;
  return true;
}
function pad2(n) { return String(n).padStart(2, "0"); }
function fmtDM(dia, mes) { return `${pad2(dia)}/${pad2(mes)}`; }

// ─── Ordenação por mês/dia ┣━━━━━━━━━━━━━━
function ordenarPorAno(lista, hoje = new Date()) {
  const m0 = hoje.getMonth() + 1, d0 = hoje.getDate();
  const score = (d, m) => (m < m0 || (m === m0 && d < d0)) ? (m + 12) * 100 + d : m * 100 + d;
  return [...lista].sort((a, b) => score(a.dia, a.mes) - score(b.dia, b.mes));
}

export { setAniversario, getAniversario, removerAniversario, todosAniversarios, addAniversarioGp, delAniversarioGp, delAniversarioGpAll, getAniversariosDoGrupo, getGruposDoNumero, getAniversariantes, syncEntradaGrupo, syncSaidaGrupo, ativarGrupo, desativarGrupo, gruposAtivos, grupoAtivo, jaEnviou, marcarEnviado, salvarTema, getTema, limparTema, listarTemas, agendarTesteAniversario, listarTestesAniversario, testesAniversarioVencidos, removerTesteAniversario, limparTestesAniversario, salvarTemaTesteAniversario, getTemaTesteAniversario, limparTemaTesteAniversario, validarData, fmtDM, ordenarPorAno };
