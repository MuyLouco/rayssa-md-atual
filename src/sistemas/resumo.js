import { db } from "../banco/db.js";

// Resumo semanal automático — sexta 22:00 (TZ Brasil, fixado em index.js)
// Usa apenas dados da tabela 'activity' (já existente) + cmd_usage + horário ativo
// derivado de ativações por dia da semana/hora (LEVE: contagem por bucket).



db.exec(`
  CREATE TABLE IF NOT EXISTS activity_hour (
    group_jid TEXT NOT NULL,
    week_key  TEXT NOT NULL, -- 'YYYY-WW'
    day       INTEGER NOT NULL, -- 0..6 dom..sab
    hour      INTEGER NOT NULL, -- 0..23
    total     INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (group_jid, week_key, day, hour)
  );
  CREATE TABLE IF NOT EXISTS resumo_semanal_log (
    group_jid TEXT NOT NULL,
    week_key  TEXT NOT NULL,
    sent_at   INTEGER NOT NULL,
    PRIMARY KEY (group_jid, week_key)
  );
  -- Snapshot da semana anterior (msg + cmd) por grupo, p/ comparação
  CREATE TABLE IF NOT EXISTS resumo_snapshot (
    group_jid TEXT NOT NULL,
    week_key  TEXT NOT NULL,
    msgs INTEGER NOT NULL DEFAULT 0,
    cmds INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (group_jid, week_key)
  );
`);

const S = {
  incHora:    db.prepare(`INSERT INTO activity_hour(group_jid,week_key,day,hour,total) VALUES(?,?,?,?,1)
                          ON CONFLICT(group_jid,week_key,day,hour) DO UPDATE SET total = total + 1`),
  topHora:    db.prepare(`SELECT day,hour,total FROM activity_hour WHERE group_jid=? AND week_key=? ORDER BY total DESC LIMIT 1`),
  msgGrp:     db.prepare(`SELECT IFNULL(SUM(total),0) t FROM activity WHERE group_jid=? AND type IN ('msg','audio','fig')`),
  cmdGrp:     db.prepare(`SELECT IFNULL(SUM(total),0) t FROM activity WHERE group_jid=? AND type='cmd'`),
  topUser:    db.prepare(`SELECT number, IFNULL(SUM(total),0) total FROM activity WHERE group_jid=? GROUP BY number ORDER BY total DESC LIMIT 1`),
  userByType: db.prepare(`SELECT type, total FROM activity WHERE group_jid=? AND number=?`),
  zeraGrupo:  db.prepare(`DELETE FROM activity WHERE group_jid=?`),
  zeraHora:   db.prepare(`DELETE FROM activity_hour WHERE group_jid=? AND week_key=?`),
  setSnap:    db.prepare(`INSERT OR REPLACE INTO resumo_snapshot(group_jid,week_key,msgs,cmds) VALUES(?,?,?,?)`),
  getLastSnap:db.prepare(`SELECT * FROM resumo_snapshot WHERE group_jid=? ORDER BY week_key DESC LIMIT 1`),
  hasSent:    db.prepare(`SELECT 1 FROM resumo_semanal_log WHERE group_jid=? AND week_key=?`),
  markSent:   db.prepare(`INSERT OR IGNORE INTO resumo_semanal_log(group_jid,week_key,sent_at) VALUES(?,?,?)`),
};

function semanaKey(d = new Date()) {
  // Formato YYYY-WW (semana ISO simplificada via timezone SP).
  const fmt = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric" });
  const ano = fmt.format(d);
  // contagem de semana = floor((dia do ano - 1) / 7) + 1
  const start = new Date(`${ano}-01-01T00:00:00-03:00`).getTime();
  const dias = Math.floor((d.getTime() - start) / 86_400_000);
  const wk = String(Math.floor(dias / 7) + 1).padStart(2, "0");
  return `${ano}-${wk}`;
}

function registrarHora(groupJid, date = new Date()) {
  if (!groupJid) return;
  const f = new Intl.DateTimeFormat("en-US", { timeZone: "America/Sao_Paulo", weekday: "short", hour: "2-digit", hour12: false });
  const parts = f.formatToParts(date).reduce((o,p)=>{o[p.type]=p.value;return o;},{});
  const map = { Sun:0, Mon:1, Tue:2, Wed:3, Thu:4, Fri:5, Sat:6 };
  const day = map[parts.weekday] ?? 0;
  let hour = parseInt(parts.hour, 10);
  if (hour === 24) hour = 0;
  S.incHora.run(groupJid, semanaKey(date), day, hour);
}

const DIAS_PT = ["domingo","segunda","terça","quarta","quinta","sexta","sábado"];

function pct(atual, anterior) {
  if (!anterior) return null;
  const diff = ((atual - anterior) / anterior) * 100;
  const sign = diff >= 0 ? "+" : "";
  return `${sign}${Math.round(diff)}%`;
}

function montarResumo(groupJid, nomeUsuario = (n) => `@${n}`) {
  const wk = semanaKey();
  const msgs = S.msgGrp.get(groupJid).t | 0;
  const cmds = S.cmdGrp.get(groupJid).t | 0;
  const top = S.topUser.get(groupJid);
  const ult = S.getLastSnap.get(groupJid);

  const pctMsgs = pct(msgs, ult?.msgs);
  const pctCmds = pct(cmds, ult?.cmds);

  let topInfo = null;
  if (top?.number) {
    const detalhes = S.userByType.all(groupJid, top.number);
    let m = 0, c = 0;
    for (const r of detalhes) {
      if (r.type === "cmd") c += r.total;
      else m += r.total;
    }
    topInfo = { numero: top.number, msg: m, cmd: c, total: top.total };
  }

  const topH = S.topHora.get(groupJid, wk);
  const horarioAtivo = topH
    ? `${DIAS_PT[topH.day]} • ${String(topH.hour).padStart(2,"0")}h às ${String((topH.hour+1)%24).padStart(2,"0")}h`
    : "—";

  const subiu = (msgs >= (ult?.msgs || 0));

  return {
    msgs, cmds, pctMsgs, pctCmds, topInfo, horarioAtivo, wk, subiu,
  };
}

function snapshotEResetar(groupJid) {
  const wk = semanaKey();
  const msgs = S.msgGrp.get(groupJid).t | 0;
  const cmds = S.cmdGrp.get(groupJid).t | 0;
  S.setSnap.run(groupJid, wk, msgs, cmds);
  S.zeraGrupo.run(groupJid);
  S.zeraHora.run(groupJid, wk);
}

function jaEnviado(jid, wk)  { return !!S.hasSent.get(jid, wk); }
function marcarEnviado(jid, wk) { S.markSent.run(jid, wk, Date.now()); }

export { semanaKey, registrarHora, montarResumo, snapshotEResetar, jaEnviado, marcarEnviado, DIAS_PT };
