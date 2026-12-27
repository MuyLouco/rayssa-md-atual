import { getAnti, getConfig } from "../banco/db.js";
import { aplicarPunicao } from "../ajudantes/anti_helpers.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — filtros/antifake.js                     \\
//   Punir números de DDI estrangeiro.                     \\
// ════════════════════════════════════════════════════════ \\




function ddiLocal() { return getConfig("ddi_local", "55"); }
function isFake(numero) {
  return !String(numero).startsWith(ddiLocal());
}

const _fakeBanCache = new Map(); // numero -> ts

async function checkAntiFake(ctx) {
  if (!ctx.eGrupo) return false;
  if (ctx.eDono || ctx.eAdminBot) return false;
  const modo = getAnti(ctx.jid, "fake");
  if (modo === "off") return false;
  if (!isFake(ctx.autorNumber)) return false;

  // Throttle: não tenta punir a mesma pessoa em < 30s
  const last = _fakeBanCache.get(ctx.autorNumber) || 0;
  if (Date.now() - last < 30_000) return true;
  _fakeBanCache.set(ctx.autorNumber, Date.now());
  await aplicarPunicao(ctx, modo, "Número estrangeiro (fake).", "ANTI-FAKE");
  return true;
}

export { checkAntiFake, isFake, ddiLocal };
