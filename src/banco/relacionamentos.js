// Inicializa apenas o esquema de namoro e casamento, antes dos comandos.
import { db } from "./db.js";

db.exec(`
  CREATE TABLE IF NOT EXISTS relacionamentos (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user1      TEXT NOT NULL,
    user2      TEXT NOT NULL,
    status     TEXT NOT NULL DEFAULT 'namorando',
    desde      INTEGER NOT NULL,
    casado_em  INTEGER,
    UNIQUE(user1, user2)
  );
  CREATE TABLE IF NOT EXISTS pedidos_rel (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    de          TEXT NOT NULL,
    para        TEXT NOT NULL,
    tipo        TEXT NOT NULL,
    group_jid   TEXT NOT NULL,
    criado_at   INTEGER NOT NULL,
    UNIQUE(de, para, tipo)
  );
  CREATE INDEX IF NOT EXISTS idx_rel_u1 ON relacionamentos(user1);
  CREATE INDEX IF NOT EXISTS idx_rel_u2 ON relacionamentos(user2);
  CREATE INDEX IF NOT EXISTS idx_ped_para ON pedidos_rel(para);
`);
export { db };
