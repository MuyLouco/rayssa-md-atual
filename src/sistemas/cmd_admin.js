import { db } from "../banco/db.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — sistemas/cmd_admin.js
//   Restringe comandos a admins (por grupo ou global)
//   Usado pelos cmds: cmdadm, cmdadmg
// ════════════════════════════════════════════════════════



db.exec(`
  CREATE TABLE IF NOT EXISTS cmd_admin_global (
    cmd TEXT PRIMARY KEY,
    added_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS cmd_admin_grupo (
    group_jid TEXT NOT NULL,
    cmd       TEXT NOT NULL,
    added_at  INTEGER NOT NULL,
    PRIMARY KEY (group_jid, cmd)
  );
`);

const Q = {
  setG:    db.prepare("INSERT OR IGNORE INTO cmd_admin_global(cmd, added_at) VALUES(?, ?)"),
  unsetG:  db.prepare("DELETE FROM cmd_admin_global WHERE cmd=?"),
  hasG:    db.prepare("SELECT 1 FROM cmd_admin_global WHERE cmd=?"),
  listG:   db.prepare("SELECT cmd FROM cmd_admin_global ORDER BY cmd"),
  setGp:   db.prepare("INSERT OR IGNORE INTO cmd_admin_grupo(group_jid, cmd, added_at) VALUES(?, ?, ?)"),
  unsetGp: db.prepare("DELETE FROM cmd_admin_grupo WHERE group_jid=? AND cmd=?"),
  hasGp:   db.prepare("SELECT 1 FROM cmd_admin_grupo WHERE group_jid=? AND cmd=?"),
  listGp:  db.prepare("SELECT cmd FROM cmd_admin_grupo WHERE group_jid=? ORDER BY cmd"),
  countG:  db.prepare("SELECT COUNT(*) as t FROM cmd_admin_global"),
  countGp: db.prepare("SELECT COUNT(*) as t FROM cmd_admin_grupo"),
};

const _now = () => Math.floor(Date.now() / 1000);
const _norm = (c) => String(c || "").trim().toLowerCase().replace(/^[!.\/#]+/, "");

function setGlobal(cmd)        { const c = _norm(cmd); if (!c) return false; Q.setG.run(c, _now()); return true; }
function unsetGlobal(cmd)      { const c = _norm(cmd); if (!c) return false; const r = Q.unsetG.run(c); return r.changes > 0; }
function isGlobal(cmd)         { return !!Q.hasG.get(_norm(cmd)); }
function listGlobal()          { return Q.listG.all().map(r => r.cmd); }

function setGrupo(cmd, jid)    { const c = _norm(cmd); if (!c || !jid) return false; Q.setGp.run(jid, c, _now()); return true; }
function unsetGrupo(cmd, jid)  { const c = _norm(cmd); if (!c || !jid) return false; const r = Q.unsetGp.run(jid, c); return r.changes > 0; }
function isGrupo(cmd, jid)     { return !!Q.hasGp.get(jid, _norm(cmd)); }
function listGrupo(jid)        { return Q.listGp.all(jid).map(r => r.cmd); }

function requerAdmin(cmd, jid) {
  const c = _norm(cmd);
  if (!c) return false;
  if (isGlobal(c)) return true;
  if (jid && isGrupo(c, jid)) return true;
  return false;
}

function totalRegistros() {
  return { global: Q.countG.get().t, grupos: Q.countGp.get().t };
}

export { setGlobal, unsetGlobal, isGlobal, listGlobal, setGrupo, unsetGrupo, isGrupo, listGrupo, requerAdmin, totalRegistros };
