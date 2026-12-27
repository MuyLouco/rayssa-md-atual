import crypto from "node:crypto";
import { db } from "../banco/db.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — sistemas/cmd_users_tracker.js
//   Conta quantos usuários únicos já usaram algum cmd
//   (anônimo: armazena só um hash, sem dados pessoais)
// ════════════════════════════════════════════════════════




db.exec(`
  CREATE TABLE IF NOT EXISTS cmd_users (
    user_hash TEXT PRIMARY KEY,
    first_at  INTEGER NOT NULL
  );
`);

const Q = {
  ins:   db.prepare("INSERT OR IGNORE INTO cmd_users(user_hash, first_at) VALUES(?, ?)"),
  count: db.prepare("SELECT COUNT(*) as t FROM cmd_users"),
};

function _hash(id) {
  return crypto.createHash("sha256").update(String(id || "")).digest("hex").slice(0, 32);
}

function registrarUsuario(id) {
  if (!id) return;
  try { Q.ins.run(_hash(id), Math.floor(Date.now() / 1000)); } catch {}
}

function totalUsuariosUnicos() {
  try { return Q.count.get().t || 0; } catch { return 0; }
}

export { registrarUsuario, totalUsuariosUnicos };
