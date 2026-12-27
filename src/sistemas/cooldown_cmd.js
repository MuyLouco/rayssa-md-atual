
import { getConfig, setConfig } from "../banco/db.js";
import { wrapReply as __rmd_wrap } from "../nucleo/ui_visual.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — sistemas/cooldown_cmd.js                  \\
//   Limitador de uso de comandos (anti-flood/anti-lag).    \\
//   • Cooldown POR USUÁRIO: 1 cmd a cada N segundos.        \\
//   • Cooldown GERAL (por chat/grupo): 1 cmd a cada N       \\
//     segundos, independente de quem usou.                 \\
//   Vale pra TODO MUNDO — dono e admin também entram, sem   \\
//   bypass, como pedido.                                    \\
//   Tempo configurável pelo dono via !paineldono cooldown.  \\
// ════════════════════════════════════════════════════════ \\

const CHAVE_CONFIG     = "cooldown_cmd_segundos";
const PADRAO_SEGUNDOS  = 3;
const MIN_SEGUNDOS     = 1;
const MAX_SEGUNDOS     = 120;

// Estado em memória — não precisa persistir no banco, é só pra
// throttle em tempo real (reinicia zerado a cada restart, sem problema).
const _ultimoUsoPorUsuario = new Map(); // autorNumber -> timestamp (ms)
const _ultimoUsoPorChat    = new Map(); // jid          -> timestamp (ms)

// Limpeza esporádica pra não crescer infinito em bots com muito uso.
const _TTL_MS  = 10 * 60_000; // 10 minutos
let _ultimaLimpeza = 0;
function _limparMapasAntigos() {
  const agora = Date.now();
  if (agora - _ultimaLimpeza < 60_000) return; // no máximo 1x por minuto
  _ultimaLimpeza = agora;
  for (const [k, ts] of _ultimoUsoPorUsuario) if (agora - ts > _TTL_MS) _ultimoUsoPorUsuario.delete(k);
  for (const [k, ts] of _ultimoUsoPorChat)    if (agora - ts > _TTL_MS) _ultimoUsoPorChat.delete(k);
}

// ── Configuração (tempo em segundos) ┣━━━━━━━━━━━━━━

function getCooldownSegundos() {
  const v = parseInt(getConfig(CHAVE_CONFIG, String(PADRAO_SEGUNDOS)), 10);
  if (!Number.isFinite(v) || v < MIN_SEGUNDOS) return PADRAO_SEGUNDOS;
  return v;
}

function setCooldownSegundos(segundos) {
  const v = parseInt(segundos, 10);
  if (!Number.isFinite(v) || v < MIN_SEGUNDOS || v > MAX_SEGUNDOS) return false;
  setConfig(CHAVE_CONFIG, String(v));
  return true;
}

function getLimitesConfig() {
  return { min: MIN_SEGUNDOS, max: MAX_SEGUNDOS, padrao: PADRAO_SEGUNDOS };
}

// ── Verificação ┣━━━━━━━━━━━━━━
// Retorna true se BLOQUEOU (e já respondeu o usuário). Retorna false se
// pode seguir normalmente — nesse caso, registrarUsoCooldown(ctx) deve
// ser chamado depois que o comando executar com sucesso.

function _formatarSegundos(n) {
  return n === 1 ? "1 segundo" : `${n} segundos`;
}

function verificarCooldown(ctx) {
  if (!ctx?.autorNumber || !ctx?.jid) return false;

  _limparMapasAntigos();

  const cooldownSeg = getCooldownSegundos();
  const cooldownMs  = cooldownSeg * 1000;
  const agora       = Date.now();

  // 1) Cooldown por usuário — sem bypass pra dono/admin, como pedido.
  const ultimoUser = _ultimoUsoPorUsuario.get(ctx.autorNumber) || 0;
  const passouUser = agora - ultimoUser;
  if (passouUser < cooldownMs) {
    const restanteSeg = Math.max(1, Math.ceil((cooldownMs - passouUser) / 1000));
    ctx.reply(__rmd_wrap(
      `🕒 Aguarde ${_formatarSegundos(restanteSeg)} para usar um novo comando.`
    )).catch(() => {});
    return true;
  }

  // 2) Cooldown geral do chat (grupo ou PV) — só 1 comando por vez.
  const ultimoChat = _ultimoUsoPorChat.get(ctx.jid) || 0;
  const passouChat = agora - ultimoChat;
  if (passouChat < cooldownMs) {
    const restanteSeg = Math.max(1, Math.ceil((cooldownMs - passouChat) / 1000));
    ctx.reply(__rmd_wrap(
      `⏳ O sistema está processando. Aguarde ${_formatarSegundos(restanteSeg)}.`
    )).catch(() => {});
    return true;
  }

  return false;
}

// Marca o uso como concluído — chamar só depois que o comando rodou com sucesso.
function registrarUsoCooldown(ctx) {
  if (!ctx?.autorNumber || !ctx?.jid) return;
  const agora = Date.now();
  _ultimoUsoPorUsuario.set(ctx.autorNumber, agora);
  _ultimoUsoPorChat.set(ctx.jid, agora);
}

export {
  getCooldownSegundos,
  setCooldownSegundos,
  getLimitesConfig,
  verificarCooldown,
  registrarUsoCooldown,
};
