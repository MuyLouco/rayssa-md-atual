import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
import { db } from "../banco/db.js";
import { logger } from "../ferramentas/logger.js";
import * as L from "./lealdade.js";
import * as pag from "./pagamento.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — sistemas/saldo.js                         \\
//   SALDO em RAYCOIN (RC). 1 RC = R$ 1,00.                \\
//                                                          \\
//   • Saldo por usuário (em RC)                            \\
//   • Histórico de transações (auditável)                  \\
//   • Recarga via PIX (única coisa que cobra $$ de verdade)\\
//   • Pagar produtos (aluguel/VIP/etc) com RC              \\
//   • Integração com sistemas/lealdade.js (cashback +      \\
//     créditos de cortesia inteligentes)                   \\
// ════════════════════════════════════════════════════════ \\




// ── CONFIG MOEDA ┣━━━━━━━━━━━━━━
const MOEDA          = "Raycoin";
const MOEDA_ABREV    = "RC";
const MOEDA_EMOJI    = "🪙";
const TAXA_REAL      = 1; // 1 RC = R$ 1,00  (resposta do dono)
const RECARGA_MIN_RC = 1;

// reais → RC
const realParaRC = (r) => Math.round((Number(r) || 0) / TAXA_REAL * 100) / 100;
// RC → reais
const rcParaReal = (rc) => Math.round((Number(rc) || 0) * TAXA_REAL * 100) / 100;
// label bonito
const fmtRC = (rc) => `${MOEDA_EMOJI} ${Number(rc || 0).toFixed(2)} ${MOEDA_ABREV}`;

// ── TABELAS ┣━━━━━━━━━━━━━━
db.exec(`
  CREATE TABLE IF NOT EXISTS saldo_usuarios (
    user_jid     TEXT PRIMARY KEY,
    saldo        REAL    NOT NULL DEFAULT 0,    -- em RC
    cortesia     INTEGER NOT NULL DEFAULT 1,    -- créditos de cortesia (lealdade)
    created_at   INTEGER NOT NULL,
    last_cort_mm INTEGER NOT NULL DEFAULT 0,    -- compat antigo
    gasto_total  REAL    NOT NULL DEFAULT 0,    -- total já gasto (RC) — base da lealdade
    recarga_total REAL   NOT NULL DEFAULT 0,    -- total já recarregado (RC)
    tier         TEXT    NOT NULL DEFAULT 'bronze'
  );

  CREATE TABLE IF NOT EXISTS saldo_transacoes (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    user_jid     TEXT    NOT NULL,
    tipo         TEXT    NOT NULL,   -- 'recarga' | 'credito' | 'compra' | 'debito' | 'ajuste' | 'cashback' | 'bonus'
    valor        REAL    NOT NULL,   -- + crédito / - débito (em RC)
    saldo_apos   REAL    NOT NULL,
    descricao    TEXT,
    referencia   TEXT,               -- payment_id, comando, etc.
    timestamp    INTEGER NOT NULL
  );
  CREATE INDEX IF NOT EXISTS idx_saldo_tx_user ON saldo_transacoes(user_jid, timestamp DESC);
`);

// Migrações idempotentes (para bancos antigos)
try {
  const cols = db.prepare("PRAGMA table_info(saldo_usuarios)").all().map(c => c.name);
  if (!cols.includes("gasto_total"))   db.exec("ALTER TABLE saldo_usuarios ADD COLUMN gasto_total REAL NOT NULL DEFAULT 0");
  if (!cols.includes("recarga_total")) db.exec("ALTER TABLE saldo_usuarios ADD COLUMN recarga_total REAL NOT NULL DEFAULT 0");
  if (!cols.includes("tier"))          db.exec("ALTER TABLE saldo_usuarios ADD COLUMN tier TEXT NOT NULL DEFAULT 'bronze'");
} catch (e) { logger?.warn?.(`[SALDO] migração: ${e.message}`); }

const _now = () => Math.floor(Date.now() / 1000);
const _mm  = () => new Date().getMonth() + 1;

// ── PREPARED ┣━━━━━━━━━━━━━━
const Q = {
  get:       db.prepare("SELECT * FROM saldo_usuarios WHERE user_jid=?"),
  upsert:    db.prepare(`
    INSERT INTO saldo_usuarios(user_jid, saldo, cortesia, created_at, last_cort_mm)
    VALUES(?, 0, 0, ?, ?)
    ON CONFLICT(user_jid) DO NOTHING
  `),
  setSaldo:  db.prepare("UPDATE saldo_usuarios SET saldo=? WHERE user_jid=?"),
  inc:       db.prepare("UPDATE saldo_usuarios SET saldo=saldo+? WHERE user_jid=?"),
  incGasto:  db.prepare("UPDATE saldo_usuarios SET gasto_total=gasto_total+? WHERE user_jid=?"),
  incRec:    db.prepare("UPDATE saldo_usuarios SET recarga_total=recarga_total+? WHERE user_jid=?"),
  setTier:   db.prepare("UPDATE saldo_usuarios SET tier=? WHERE user_jid=?"),
  incCort:   db.prepare("UPDATE saldo_usuarios SET cortesia=cortesia+? WHERE user_jid=?"),
  setCort:   db.prepare("UPDATE saldo_usuarios SET cortesia=? WHERE user_jid=?"),
  list:      db.prepare("SELECT * FROM saldo_usuarios ORDER BY saldo DESC LIMIT ?"),
  count:     db.prepare("SELECT COUNT(*) as t FROM saldo_usuarios"),
  sum:       db.prepare("SELECT COALESCE(SUM(saldo),0) as t FROM saldo_usuarios"),
  logIns:    db.prepare(`
    INSERT INTO saldo_transacoes(user_jid, tipo, valor, saldo_apos, descricao, referencia, timestamp)
    VALUES(?, ?, ?, ?, ?, ?, ?)
  `),
  logUser:   db.prepare("SELECT * FROM saldo_transacoes WHERE user_jid=? ORDER BY timestamp DESC LIMIT ?"),
  logAll:    db.prepare("SELECT * FROM saldo_transacoes ORDER BY timestamp DESC LIMIT ?"),
};

// ── HELPERS ┣━━━━━━━━━━━━━━
function registrarUsuario(userJid) { Q.upsert.run(userJid, _now(), _mm()); }

function getSaldo(userJid) {
  registrarUsuario(userJid);
  const r = Q.get.get(userJid);
  return r ? Number(r.saldo) : 0;
}

function getInfoSaldo(userJid) {
  registrarUsuario(userJid);
  return Q.get.get(userJid);
}

function getCortesiaCreditos(userJid) {
  const r = getInfoSaldo(userJid);
  return r ? Number(r.cortesia || 0) : 0;
}

function _logTx(userJid, tipo, valor, saldoApos, descricao, referencia) {
  Q.logIns.run(userJid, tipo, Number(valor), Number(saldoApos), descricao || "", referencia || "", _now());
}

// ── ESCRITA SALDO ┣━━━━━━━━━━━━━━
function adicionarSaldo(userJid, valor, descricao = "", referencia = "", tipo = "credito") {
  registrarUsuario(userJid);
  const v = Number(valor);
  if (!isFinite(v) || v <= 0) return { ok: false, msg: "Valor inválido" };
  Q.inc.run(v, userJid);
  const novo = getSaldo(userJid);
  _logTx(userJid, tipo, v, novo, descricao, referencia);
  logger?.info?.(`[SALDO] +${v.toFixed(2)} RC → ${userJid} (${tipo})`);
  return { ok: true, saldo: novo };
}

function removerSaldo(userJid, valor, descricao = "", referencia = "", opts = {}) {
  registrarUsuario(userJid);
  const v = Number(valor);
  if (!isFinite(v) || v <= 0) return { ok: false, msg: "Valor inválido" };
  const atual = getSaldo(userJid);
  if (atual < v && !opts.permitirNegativo) {
    return { ok: false, msg: `Saldo insuficiente. Você tem ${fmtRC(atual)}, precisa ${fmtRC(v)}.`,
             saldo: atual, necessario: v, faltam: Math.max(0, v - atual) };
  }
  Q.inc.run(-v, userJid);
  const novo = getSaldo(userJid);
  _logTx(userJid, opts.tipo || "debito", -v, novo, descricao, referencia);
  logger?.info?.(`[SALDO] -${v.toFixed(2)} RC → ${userJid} (${opts.tipo || "debito"})`);
  return { ok: true, saldo: novo };
}

/**
 * Pagar um produto da MD usando saldo. Já aplica lealdade (cashback + créditos).
 * Retorna { ok, saldo, cashback, bonus, tier, faltam? }.
 */
function aplicarLealdadeCompra(userJid, valor, produto, referencia) {
  Q.incGasto.run(Number(valor), userJid);
  let lealdade = { cashback: 0, bonus: 0, tier: null };
  try { lealdade = L.processarCompra(userJid, Number(valor), produto, referencia); }
  catch (e) { logger?.warn?.(`[SALDO] lealdade falhou: ${e.message}`); }
  return { ok: true, saldo: getSaldo(userJid), ...lealdade };
}

function pagarComSaldo(userJid, valor, produto, referencia = "") {
  return db.transaction(() => {
    const r = removerSaldo(userJid, valor, `Compra: ${produto}`, referencia, { tipo: "compra" });
    if (!r.ok) return r;
    return aplicarLealdadeCompra(userJid, valor, produto, referencia);
  })();
}

// A reserva usa o próprio livro de transações; nenhum saldo fica apenas em memória.
// Finalização, crédito de fidelidade e aluguel são confirmados na mesma transação SQLite.
const Qreserva = {
  find: db.prepare("SELECT * FROM saldo_transacoes WHERE user_jid=? AND referencia=? AND tipo IN ('reserva_aluguel','reserva_cancelada','compra') ORDER BY id LIMIT 1"),
  pending: db.prepare("SELECT * FROM saldo_transacoes WHERE tipo='reserva_aluguel' AND referencia LIKE 'site-rent:%'"),
  finish: db.prepare("UPDATE saldo_transacoes SET tipo=?, descricao=? WHERE id=? AND tipo='reserva_aluguel'"),
};
function referenciaReserva(orderId) {
  if (!/^wallet_[A-Za-z0-9_-]{12,100}$/.test(String(orderId||""))) throw new Error("Identificação da compra inválida. Atualize o site.");
  return "site-rent:"+orderId;
}
function reservarAluguel(userJid, valor, produto, orderId) {
  const ref = referenciaReserva(orderId);
  return db.transaction(() => {
    const anterior = Qreserva.find.get(userJid, ref);
    if (anterior) throw new Error("Esta compra já foi processada ou está em andamento. Confira sua carteira e seus grupos antes de repetir.");
    const r = removerSaldo(userJid, valor, `Reserva: ${produto}`, ref, { tipo: "reserva_aluguel" });
    if (!r.ok) throw new Error(r.msg);
    return r;
  })();
}
function confirmarReservaAluguel(userJid, produto, orderId) {
  const ref = referenciaReserva(orderId);
  return db.transaction(() => {
    const row = Qreserva.find.get(userJid, ref);
    if (!row || row.tipo !== "reserva_aluguel" || !(row.valor < 0)) throw new Error("Reserva de saldo não disponível.");
    const changed = Qreserva.finish.run("compra", `Compra: ${produto}`, row.id);
    if (changed.changes !== 1) throw new Error("Reserva de saldo já processada.");
    return aplicarLealdadeCompra(userJid, -Number(row.valor), produto, ref);
  })();
}
function estornarReservaAluguel(userJid, orderId) {
  const ref = referenciaReserva(orderId);
  return db.transaction(() => {
    const row = Qreserva.find.get(userJid, ref);
    if (!row || row.tipo !== "reserva_aluguel") return false;
    if (Qreserva.finish.run("reserva_cancelada", "Reserva de aluguel cancelada", row.id).changes !== 1) return false;
    const result = adicionarSaldo(userJid, -Number(row.valor), "Estorno de reserva de aluguel", ref, "estorno");
    if (!result?.ok) throw new Error("Falha ao estornar reserva de aluguel.");
    return true;
  })();
}
// Na inicialização do processo único do bot, operações interrompidas são devolvidas.
// Compras confirmadas nunca entram nesta consulta.
function recuperarReservasAluguel() {
  let count = 0;
  for (const row of Qreserva.pending.all()) {
    if (estornarReservaAluguel(row.user_jid, String(row.referencia).slice("site-rent:".length))) count++;
  }
  if (count) logger?.warn?.(`[SALDO] ${count} reserva(s) de aluguel interrompida(s) estornada(s).`);
  return count;
}

function setSaldo(userJid, valor) {
  registrarUsuario(userJid);
  const antes = getSaldo(userJid);
  const novo  = Number(valor) || 0;
  Q.setSaldo.run(novo, userJid);
  _logTx(userJid, "ajuste", novo - antes, novo, "Saldo redefinido pelo dono", "ajuste-manual");
  return { ok: true, saldo: novo };
}

// ── CORTESIAS (créditos da lealdade) ┣━━━━━━━━━━━━━━
function adicionarCortesia(userJid, qtd = 1, motivo = "bônus") {
  registrarUsuario(userJid);
  Q.incCort.run(Number(qtd) || 0, userJid);
  _logTx(userJid, "bonus", 0, getSaldo(userJid), `+${qtd} cortesia (${motivo})`, "lealdade");
}

function consumirCortesia(userJid) {
  const atual = getCortesiaCreditos(userJid);
  if (atual <= 0) return false;
  Q.setCort.run(atual - 1, userJid);
  _logTx(userJid, "debito", 0, getSaldo(userJid), `-1 cortesia consumida`, "lealdade");
  return true;
}

// ── HISTÓRICO / RANKING ┣━━━━━━━━━━━━━━
function historicoUsuario(userJid, limite = 20) {
  return Q.logUser.all(userJid, Math.max(1, Math.min(200, Number(limite) || 20)));
}
function historicoGeral(limite = 50) { return Q.logAll.all(Math.max(1, Math.min(500, Number(limite) || 50))); }
function topSaldo(limite = 10)       { return Q.list.all(Math.max(1, Math.min(100, Number(limite) || 10))); }
function totalUsuariosSaldo()        { return Q.count.get().t; }
function somaSaldoTotal()            { return Number(Q.sum.get().t || 0); }

// ── (compat) cortesia mensal — agora deprecated, mantido p/ não quebrar ┣━━━━
function tickCortesiaMensal() { return 0; /* substituído pelo sistema de lealdade */ }

// =====================================================================
//  RECARGA via Mercado Pago / pagamento.js
//  Esta é a ÚNICA função do bot que cobra dinheiro real.
// =====================================================================
async function recarregarSaldo(sock, userJid, valorReais, opts = {}) {
  const v = Number(valorReais);
  if (!isFinite(v) || v < RECARGA_MIN_RC) {
    return { ok: false, msg: `Valor mínimo de recarga: R$ ${RECARGA_MIN_RC.toFixed(2)}` };
  }
  const rc = realParaRC(v);

  
  if (typeof pag.iniciarCobrancaPersonalizada === "function") {
    return pag.iniciarCobrancaPersonalizada(sock, userJid, {
      tipo:       opts.tipo || "recarga_saldo",
      valor:      v,
      label:      opts.label || `Recarga ${fmtRC(rc)} (R$ ${v.toFixed(2)})`,
      isIOS:      !!opts.isIOS,
      destinoJid: opts.destinoJid || userJid,
      quoted:     opts.quoted || null,
      callback: ({ payment_id } = {}) => {
        adicionarSaldo(userJid, rc, `Recarga via PIX (R$ ${v.toFixed(2)})`, payment_id || "pix", "recarga");
        try { Q.incRec.run(rc, userJid); } catch {}
        // bônus de recarga (lealdade)
        try { L.processarRecarga(userJid, rc); } catch {}
        if (typeof opts.onApprove === "function") {
          try { opts.onApprove({ payment_id, valor: v, rc }); } catch {}
        }
      },
    });
  }
  // fallback modo dev (sem MP)
  const r = adicionarSaldo(userJid, rc, "Recarga (modo direto)", "dev", "recarga");
  try { Q.incRec.run(rc, userJid); } catch {}
  try { L.processarRecarga(userJid, rc); } catch {}
  return r;
}

// ── EXPORTS ┣━━━━━━━━━━━━━━
export {
  // moeda
  MOEDA, MOEDA_ABREV, MOEDA_EMOJI, TAXA_REAL, RECARGA_MIN_RC,
  fmtRC, realParaRC, rcParaReal,

  // leitura
  registrarUsuario, getSaldo, getInfoSaldo, getCortesiaCreditos,
  topSaldo, totalUsuariosSaldo, somaSaldoTotal,

  // escrita
  adicionarSaldo, removerSaldo, pagarComSaldo, setSaldo,
  reservarAluguel, confirmarReservaAluguel, estornarReservaAluguel, recuperarReservasAluguel,
  adicionarCortesia, consumirCortesia,

  // histórico
  historicoUsuario, historicoGeral,

  // ticks
  tickCortesiaMensal,

  // recarga via PIX
  recarregarSaldo,

  // acesso interno (para lealdade.js)
  Q as _Q,
};

const saldoApi = {
  MOEDA: MOEDA,
  MOEDA_ABREV: MOEDA_ABREV,
  MOEDA_EMOJI: MOEDA_EMOJI,
  TAXA_REAL: TAXA_REAL,
  RECARGA_MIN_RC: RECARGA_MIN_RC,
  fmtRC: fmtRC,
  realParaRC: realParaRC,
  rcParaReal: rcParaReal,
  registrarUsuario: registrarUsuario,
  getSaldo: getSaldo,
  getInfoSaldo: getInfoSaldo,
  getCortesiaCreditos: getCortesiaCreditos,
  topSaldo: topSaldo,
  totalUsuariosSaldo: totalUsuariosSaldo,
  somaSaldoTotal: somaSaldoTotal,
  adicionarSaldo: adicionarSaldo,
  removerSaldo: removerSaldo,
  pagarComSaldo: pagarComSaldo,
  setSaldo: setSaldo,
  adicionarCortesia: adicionarCortesia,
  consumirCortesia: consumirCortesia,
  historicoUsuario: historicoUsuario,
  historicoGeral: historicoGeral,
  tickCortesiaMensal: tickCortesiaMensal,
  recarregarSaldo: recarregarSaldo,
  _Q: Q,
};
export default saldoApi;
