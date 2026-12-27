import { db } from "../banco/db.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — sistemas/rgtake.js
//   Nome fixo registrado por usuário para o comando !take.
//   Quando registrado, esse nome é usado automaticamente no
//   !take (e no atalho "t") em vez do nome do perfil.
// ════════════════════════════════════════════════════════

db.exec(`
  CREATE TABLE IF NOT EXISTS rgtake (
    number     TEXT PRIMARY KEY,
    nome       TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
`);

const S = {
  set: db.prepare(`INSERT OR REPLACE INTO rgtake(number, nome, created_at) VALUES(?, ?, ?)`),
  get: db.prepare(`SELECT * FROM rgtake WHERE number = ?`),
  del: db.prepare(`DELETE FROM rgtake WHERE number = ?`),
};

function setRgTake(numero, nome) {
  S.set.run(numero, nome, Date.now());
}

function getRgTake(numero) {
  const row = S.get.get(numero);
  return row ? row.nome : null;
}

function rmRgTake(numero) {
  S.del.run(numero);
}

export { setRgTake, getRgTake, rmRgTake };
