import { db } from "../banco/db.js";
import { logger } from "../ferramentas/logger.js";
import * as saldo from "./saldo.js";
import * as premiumDb from "../banco/db.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — sistemas/vip.js  (REFATORADO p/ saldo)    \\
//   VIP de USUÁRIO e VIP de GRUPO pagos em Raycoin (RC).  \\
//   Nada mais cobra PIX aqui — só a recarga (saldo.js).   \\
// ════════════════════════════════════════════════════════ \\





// ── Sync com a tabela legacy `premium` (usada por isPremiumUser/ctx.ePremium)
function _prem() { return premiumDb; }
function _digits(j) { return String(j || "").replace(/\D/g, ""); }
function _syncPremiumAdd(userJid, dias) {
  const n = _digits(userJid);
  if (!n) return;
  try {
    const p = _prem();
    // Infinito → 100 anos. Dias normais → soma.
    const d = (Number(dias) || 0) <= 0 ? 36500 : Math.max(1, Number(dias));
    p?.addPremium?.(n, d);
  } catch (e) { logger?.warn?.(`[VIP→prem] ${e?.message || e}`);
 }
}
function _syncPremiumDel(userJid) {
  const n = _digits(userJid);
  if (!n) return;
  try { _prem()?.removePremium?.(n); } catch {}
}

// ── PLANOS (em RC) ┣━━━━━━━━━━━━━━
const PLANOS_VIP = [
  { id: 1, dias: 7,   label: "7 dias",   precoRC: 8.67   },
  { id: 2, dias: 15,  label: "15 dias",  precoRC: 15.16  },
  { id: 3, dias: 30,  label: "30 dias",  precoRC: 23.83  },
  { id: 4, dias: 60,  label: "60 dias",  precoRC: 41.17  },
  { id: 5, dias: 90,  label: "90 dias",  precoRC: 56.32  },
  { id: 6, dias: 0,   label: "Infinito", precoRC: 129.97 },
].map(p => ({ ...p, valor: p.precoRC, preco: `${p.precoRC} ${saldo.MOEDA_ABREV}` }));

const PLANOS_VIPGP = [
  { id: 1, dias: 7,   label: "7 dias (grupo)",   precoRC: 5.42  },
  { id: 2, dias: 15,  label: "15 dias (grupo)",  precoRC: 9.75  },
  { id: 3, dias: 30,  label: "30 dias (grupo)",  precoRC: 15.16 },
  { id: 4, dias: 60,  label: "60 dias (grupo)",  precoRC: 23.83 },
  { id: 5, dias: 90,  label: "90 dias (grupo)",  precoRC: 32.49 },
  { id: 6, dias: 0,   label: "Infinito (grupo)", precoRC: 64.98 },
].map(p => ({ ...p, valor: p.precoRC, preco: `${p.precoRC} ${saldo.MOEDA_ABREV}` }));

const PLANOS_VIP_TEXTO   = PLANOS_VIP  .map(p => `💎 ${p.label} — ${saldo.MOEDA_EMOJI} ${p.precoRC} ${saldo.MOEDA_ABREV}`).join("\n");
const PLANOS_VIPGP_TEXTO = PLANOS_VIPGP.map(p => `👑 ${p.label} — ${saldo.MOEDA_EMOJI} ${p.precoRC} ${saldo.MOEDA_ABREV}`).join("\n");

const DIAS_INFINITO = 999999;

// ── TABELAS ┣━━━━━━━━━━━━━━
db.exec(`
  CREATE TABLE IF NOT EXISTS vip_usuarios (
    user_jid    TEXT PRIMARY KEY,
    dias        INTEGER NOT NULL DEFAULT 0,
    dias_total  INTEGER NOT NULL DEFAULT 0,
    infinito    INTEGER NOT NULL DEFAULT 0,
    advanced    INTEGER NOT NULL DEFAULT 0,
    added_at    INTEGER NOT NULL,
    save_dia    INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS vip_grupos (
    group_jid   TEXT PRIMARY KEY,
    dias        INTEGER NOT NULL DEFAULT 0,
    dias_total  INTEGER NOT NULL DEFAULT 0,
    infinito    INTEGER NOT NULL DEFAULT 0,
    advanced    INTEGER NOT NULL DEFAULT 0,
    added_at    INTEGER NOT NULL,
    save_dia    INTEGER NOT NULL DEFAULT 0,
    added_by    TEXT    NOT NULL DEFAULT ''
  );
`);


// ── Migration: adiciona added_by em vip_grupos se não existir (banco já existente) ──
try { db.prepare("ALTER TABLE vip_grupos ADD COLUMN added_by TEXT NOT NULL DEFAULT ''").run(); } catch {}
const _now = () => Math.floor(Date.now() / 1000);
const _dia = () => new Date().getDate();

const QU = {
  get:  db.prepare("SELECT * FROM vip_usuarios WHERE user_jid=?"),
  list: db.prepare("SELECT * FROM vip_usuarios ORDER BY added_at ASC"),
  add:  db.prepare(`
    INSERT INTO vip_usuarios(user_jid,dias,dias_total,infinito,advanced,added_at,save_dia)
    VALUES(@user_jid,@dias,@dias,@infinito,@advanced,@added_at,@save_dia)
    ON CONFLICT(user_jid) DO UPDATE SET
      dias       = CASE WHEN excluded.infinito=1 THEN 0
                        ELSE vip_usuarios.dias + excluded.dias END,
      dias_total = vip_usuarios.dias_total + CASE WHEN excluded.infinito=1 THEN 0 ELSE excluded.dias END,
      infinito   = CASE WHEN excluded.infinito=1 THEN 1 ELSE vip_usuarios.infinito END,
      advanced   = CASE WHEN excluded.advanced=1 THEN 1 ELSE vip_usuarios.advanced END,
      save_dia   = excluded.save_dia
  `),
  rmDias: db.prepare("UPDATE vip_usuarios SET dias=MAX(0,dias-?) WHERE user_jid=?"),
  decDia: db.prepare("UPDATE vip_usuarios SET dias=dias-1, save_dia=? WHERE user_jid=?"),
  del:    db.prepare("DELETE FROM vip_usuarios WHERE user_jid=?"),
  setAdv: db.prepare("UPDATE vip_usuarios SET advanced=? WHERE user_jid=?"),
  count:  db.prepare("SELECT COUNT(*) as t FROM vip_usuarios"),
};
const QG = {
  get:  db.prepare("SELECT * FROM vip_grupos WHERE group_jid=?"),
  list: db.prepare("SELECT * FROM vip_grupos ORDER BY added_at ASC"),
  add:  db.prepare(`
    INSERT INTO vip_grupos(group_jid,dias,dias_total,infinito,advanced,added_at,save_dia,added_by)
    VALUES(@group_jid,@dias,@dias,@infinito,@advanced,@added_at,@save_dia,@added_by)
    ON CONFLICT(group_jid) DO UPDATE SET
      dias       = CASE WHEN excluded.infinito=1 THEN 0
                        ELSE vip_grupos.dias + excluded.dias END,
      dias_total = vip_grupos.dias_total + CASE WHEN excluded.infinito=1 THEN 0 ELSE excluded.dias END,
      infinito   = CASE WHEN excluded.infinito=1 THEN 1 ELSE vip_grupos.infinito END,
      advanced   = CASE WHEN excluded.advanced=1 THEN 1 ELSE vip_grupos.advanced END,
      save_dia   = excluded.save_dia,
      added_by   = CASE WHEN excluded.added_by != '' THEN excluded.added_by ELSE vip_grupos.added_by END
  `),
  rmDias: db.prepare("UPDATE vip_grupos SET dias=MAX(0,dias-?) WHERE group_jid=?"),
  decDia: db.prepare("UPDATE vip_grupos SET dias=dias-1, save_dia=? WHERE group_jid=?"),
  del:    db.prepare("DELETE FROM vip_grupos WHERE group_jid=?"),
  setAdv: db.prepare("UPDATE vip_grupos SET advanced=? WHERE group_jid=?"),
  count:  db.prepare("SELECT COUNT(*) as t FROM vip_grupos"),
};

// ── VIP USUÁRIO ┣━━━━━━━━━━━━━━
function getVip(jid)        { return QU.get.get(jid) || null; }
function listVip()          { return QU.list.all(); }
function countVip()         { return QU.count.get().t; }
function isVip(jid)         { const r = QU.get.get(jid); return !!(r && (r.dias > 0 || r.infinito)); }
function isInfinityVip(jid) { const r = QU.get.get(jid); return !!(r && r.infinito); }
function isAdvancedVip(jid) { const r = QU.get.get(jid); return !!(r && r.advanced && (r.dias > 0 || r.infinito)); }

function addVip(userJid, dias, advanced = false) {
  const n = Number(dias) || 0;
  const inf = n <= 0 ? 1 : 0;
  QU.add.run({
    user_jid:  userJid,
    dias:      inf ? 0 : n,
    infinito:  inf,
    advanced:  advanced ? 1 : 0,
    added_at:  _now(),
    save_dia:  _dia(),
  });
  _syncPremiumAdd(userJid, dias);
  logger?.info?.(`[VIP] +${inf ? "∞" : n + "d"} → ${userJid}${advanced ? " (advanced)" : ""}`);
}
function rmDiasVip(userJid, dias)          { QU.rmDias.run(Number(dias) || 0, userJid); }
function delVip(userJid)                   { QU.del.run(userJid); _syncPremiumDel(userJid); }
function setAdvancedVip(userJid, advanced) { QU.setAdv.run(advanced ? 1 : 0, userJid); }

// ── VIP GRUPO ┣━━━━━━━━━━━━━━
function getVipGrupo(jid)        { return QG.get.get(jid) || null; }
function listVipGrupos()         { return QG.list.all(); }
function countVipGrupos()        { return QG.count.get().t; }
function isVipGrupo(jid)         { const r = QG.get.get(jid); return !!(r && (r.dias > 0 || r.infinito)); }
function isInfinityVipGrupo(jid) { const r = QG.get.get(jid); return !!(r && r.infinito); }
function isAdvancedVipGrupo(jid) { const r = QG.get.get(jid); return !!(r && r.advanced && (r.dias > 0 || r.infinito)); }

function addVipGrupo(groupJid, dias, advanced = false, addedBy = '') {
  const n = Number(dias) || 0;
  const inf = n <= 0 ? 1 : 0;
  QG.add.run({
    group_jid: groupJid,
    dias:      inf ? 0 : n,
    infinito:  inf,
    advanced:  advanced ? 1 : 0,
    added_at:  _now(),
    save_dia:  _dia(),
    added_by:  addedBy || '',
  });
}
function rmDiasVipGrupo(groupJid, dias)            { QG.rmDias.run(Number(dias) || 0, groupJid); }
function delVipGrupo(groupJid)                     { QG.del.run(groupJid); }
function setAdvancedVipGrupo(groupJid, advanced)   { QG.setAdv.run(advanced ? 1 : 0, groupJid); }

// ── TICK ┣━━━━━━━━━━━━━━
function tickVip() {
  const diaAtual = _dia();
  const expirados = { usuarios: [], grupos: [] };
  for (const r of QU.list.all()) {
    if (r.infinito) continue;
    if (r.save_dia === diaAtual) continue;
    if (r.dias <= 1) {
      QU.del.run(r.user_jid);
      _syncPremiumDel(r.user_jid);
      expirados.usuarios.push(r.user_jid);
    }
    else             { QU.decDia.run(diaAtual, r.user_jid); }
  }
  for (const r of QG.list.all()) {
    if (r.infinito) continue;
    if (r.save_dia === diaAtual) continue;
    if (r.dias <= 1) { QG.del.run(r.group_jid); expirados.grupos.push(r.group_jid); }
    else             { QG.decDia.run(diaAtual, r.group_jid); }
  }
  return expirados;
}

function formatarTempoVip(reg) {
  if (!reg) return "—";
  if (reg.infinito) return "∞ Infinito";
  if (reg.dias <= 0) return "expirado";
  return `${reg.dias} dia${reg.dias !== 1 ? "s" : ""}`;
}

// =====================================================================
//  COMPRA via SALDO (Raycoin) — sem PIX
// =====================================================================

/** Compra VIP de USUÁRIO pagando com saldo. */
function comprarVip(userJid, planoId, opts = {}) {
  const plano = PLANOS_VIP.find(p => p.id === Number(planoId));
  if (!plano) return { ok: false, msg: "Plano VIP inválido" };
  if (isInfinityVip(userJid)) return { ok: false, msg: "Você já é VIP infinito" };

  const pago = saldo.pagarComSaldo(
    userJid, plano.precoRC,
    `VIP ${plano.label}`, `vip:${plano.id}:${userJid}`,
  );
  if (!pago.ok) return pago;

  addVip(userJid, plano.dias, !!opts.advanced);

  return {
    ok: true,
    msg: `VIP ${plano.label} ativado!`,
    plano, saldo: pago.saldo,
    cashback: pago.cashback || 0,
    novosCortesia: pago.novosCortesia || 0,
    tier: pago.tier || null,
  };
}

/** Compra VIP de GRUPO pagando com saldo. */
function comprarVipGrupo(userJid, groupJid, planoId, opts = {}) {
  const plano = PLANOS_VIPGP.find(p => p.id === Number(planoId));
  if (!plano) return { ok: false, msg: "Plano VIPGP inválido" };
  if (isInfinityVipGrupo(groupJid)) return { ok: false, msg: "Este grupo já é VIP infinito" };

  const pago = saldo.pagarComSaldo(
    userJid, plano.precoRC,
    `VIPGP ${plano.label}`, `vipgp:${plano.id}:${groupJid}`,
  );
  if (!pago.ok) return pago;

  addVipGrupo(groupJid, plano.dias, !!opts.advanced);

  return {
    ok: true,
    msg: `VIPGP ${plano.label} ativado!`,
    plano, saldo: pago.saldo,
    cashback: pago.cashback || 0,
    novosCortesia: pago.novosCortesia || 0,
    tier: pago.tier || null,
  };
}

export { PLANOS_VIP, PLANOS_VIPGP, PLANOS_VIP_TEXTO, PLANOS_VIPGP_TEXTO, DIAS_INFINITO, getVip, listVip, countVip, isVip, isInfinityVip, isAdvancedVip, addVip, rmDiasVip, delVip, setAdvancedVip, getVipGrupo, listVipGrupos, countVipGrupos, isVipGrupo, isInfinityVipGrupo, isAdvancedVipGrupo, addVipGrupo, rmDiasVipGrupo, delVipGrupo, setAdvancedVipGrupo, tickVip, formatarTempoVip, comprarVip, comprarVipGrupo };

const vipApi = {
  PLANOS_VIP: PLANOS_VIP,
  PLANOS_VIPGP: PLANOS_VIPGP,
  PLANOS_VIP_TEXTO: PLANOS_VIP_TEXTO,
  PLANOS_VIPGP_TEXTO: PLANOS_VIPGP_TEXTO,
  DIAS_INFINITO: DIAS_INFINITO,
  getVip: getVip,
  listVip: listVip,
  countVip: countVip,
  isVip: isVip,
  isInfinityVip: isInfinityVip,
  isAdvancedVip: isAdvancedVip,
  addVip: addVip,
  rmDiasVip: rmDiasVip,
  delVip: delVip,
  setAdvancedVip: setAdvancedVip,
  getVipGrupo: getVipGrupo,
  listVipGrupos: listVipGrupos,
  countVipGrupos: countVipGrupos,
  isVipGrupo: isVipGrupo,
  isInfinityVipGrupo: isInfinityVipGrupo,
  isAdvancedVipGrupo: isAdvancedVipGrupo,
  addVipGrupo: addVipGrupo,
  rmDiasVipGrupo: rmDiasVipGrupo,
  delVipGrupo: delVipGrupo,
  setAdvancedVipGrupo: setAdvancedVipGrupo,
  tickVip: tickVip,
  formatarTempoVip: formatarTempoVip,
  comprarVip: comprarVip,
  comprarVipGrupo: comprarVipGrupo,
};
export default vipApi;
