import { getConfig, setConfig } from "../banco/db.js";
import { wrapReply as __rmd_wrap } from "../nucleo/ui_visual.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — sistemas/antispam.js                       \\
//   Sistema antispam configurável (separado do cooldown).   \\
//   • Cooldown GERAL por chat (todos)                       \\
//   • Cooldown INDIVIDUAL por usuário                       \\
//   • Ativa/desativa via !tempspam                          \\
//   • Avisa 1 vez por janela: se a pessoa insistir enquanto \\
//     ainda tá bloqueada, ignora silenciosamente.           \\
// ════════════════════════════════════════════════════════ \\

const CFG_ATIVO = "antispam_ativo";
const CFG_GERAL = "antispam_geral_seg";
const CFG_INDIV = "antispam_indiv_seg";

const PADRAO_GERAL = 5;
const PADRAO_INDIV = 5;
const MIN_SEG = 1;
const MAX_SEG = 600;

// Estado em memória (throttle em tempo real).
const _ultUsoUser = new Map(); // autorNumber -> ts
const _ultUsoChat = new Map(); // jid          -> ts
const _avisouUser = new Map(); // autorNumber -> ts do último aviso individual
const _avisouChat = new Map(); // jid          -> ts do último aviso geral

const _TTL_MS = 15 * 60_000;
let _ultLimpeza = 0;
function _gc() {
  const agora = Date.now();
  if (agora - _ultLimpeza < 60_000) return;
  _ultLimpeza = agora;
  for (const [k, ts] of _ultUsoUser) if (agora - ts > _TTL_MS) _ultUsoUser.delete(k);
  for (const [k, ts] of _ultUsoChat) if (agora - ts > _TTL_MS) _ultUsoChat.delete(k);
  for (const [k, ts] of _avisouUser) if (agora - ts > _TTL_MS) _avisouUser.delete(k);
  for (const [k, ts] of _avisouChat) if (agora - ts > _TTL_MS) _avisouChat.delete(k);
}

// ── Config ──────────────────────────────────────────────
function isAntispamAtivo() {
  return getConfig(CFG_ATIVO, "off") === "on";
}
function setAntispamAtivo(on) {
  setConfig(CFG_ATIVO, on ? "on" : "off");
  if (!on) {
    _ultUsoUser.clear();
    _ultUsoChat.clear();
    _avisouUser.clear();
    _avisouChat.clear();
  }
}
function getGeralSeg() {
  const v = parseInt(getConfig(CFG_GERAL, String(PADRAO_GERAL)), 10);
  return (!Number.isFinite(v) || v < MIN_SEG) ? PADRAO_GERAL : v;
}
function setGeralSeg(seg) {
  const v = parseInt(seg, 10);
  if (!Number.isFinite(v) || v < MIN_SEG || v > MAX_SEG) return false;
  setConfig(CFG_GERAL, String(v));
  return true;
}
function getIndivSeg() {
  const v = parseInt(getConfig(CFG_INDIV, String(PADRAO_INDIV)), 10);
  return (!Number.isFinite(v) || v < MIN_SEG) ? PADRAO_INDIV : v;
}
function setIndivSeg(seg) {
  const v = parseInt(seg, 10);
  if (!Number.isFinite(v) || v < MIN_SEG || v > MAX_SEG) return false;
  setConfig(CFG_INDIV, String(v));
  return true;
}
function getLimitesAntispam() {
  return { min: MIN_SEG, max: MAX_SEG, padraoGeral: PADRAO_GERAL, padraoIndiv: PADRAO_INDIV };
}

function _fmtSeg(n) { return n === 1 ? "1 segundo" : `${n} segundos`; }

// ── Verificação ─────────────────────────────────────────
// Retorna true se BLOQUEOU. Se já avisou nessa janela, apenas ignora
// silenciosamente (não faz spam de avisos).
function verificarAntispam(ctx) {
  if (!isAntispamAtivo()) return false;
  if (!ctx?.autorNumber || !ctx?.jid) return false;
  _gc();

  const agora = Date.now();
  const geralMs = getGeralSeg() * 1000;
  const indivMs = getIndivSeg() * 1000;

  // Individual
  const ultUser = _ultUsoUser.get(ctx.autorNumber) || 0;
  if (agora - ultUser < indivMs) {
    const avisou = _avisouUser.get(ctx.autorNumber) || 0;
    if (avisou <= ultUser) {
      const restante = Math.max(1, Math.ceil((indivMs - (agora - ultUser)) / 1000));
      _avisouUser.set(ctx.autorNumber, agora);
      ctx.reply(__rmd_wrap(
        `🕒 Aguarde ${_fmtSeg(restante)} para usar outro comando.`
      )).catch(() => {});
    }
    return true;
  }

  // Geral do chat
  const ultChat = _ultUsoChat.get(ctx.jid) || 0;
  if (agora - ultChat < geralMs) {
    const avisou = _avisouChat.get(ctx.jid) || 0;
    if (avisou <= ultChat) {
      const restante = Math.max(1, Math.ceil((geralMs - (agora - ultChat)) / 1000));
      _avisouChat.set(ctx.jid, agora);
      ctx.reply(__rmd_wrap(
        `⏳ Aguarde ${_fmtSeg(restante)}. O sistema está em cooldown geral.`
      )).catch(() => {});
    }
    return true;
  }

  return false;
}

function registrarUsoAntispam(ctx) {
  if (!isAntispamAtivo()) return;
  if (!ctx?.autorNumber || !ctx?.jid) return;
  const agora = Date.now();
  _ultUsoUser.set(ctx.autorNumber, agora);
  _ultUsoChat.set(ctx.jid, agora);
}

export {
  isAntispamAtivo,
  setAntispamAtivo,
  getGeralSeg,
  setGeralSeg,
  getIndivSeg,
  setIndivSeg,
  getLimitesAntispam,
  verificarAntispam,
  registrarUsoAntispam,
};
