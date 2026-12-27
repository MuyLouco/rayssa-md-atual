import { listPalavroes } from "../banco/db.js";
import { aplicarPunicao } from "../ajudantes/anti_helpers.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — filtros/antipalavrao.js                 \\
// ════════════════════════════════════════════════════════ \\




// FIX PERF: cache por grupo — evita SELECT no DB a cada mensagem
// TTL de 60s: mudanças na lista refletem em até 1 minuto
const _cache = new Map(); // jid -> { set: Set, ts: number }
const TTL = 60_000;

function getPalavroes(jid) {
  const agora = Date.now();
  const e = _cache.get(jid);
  if (e && agora - e.ts < TTL) return e.set;
  const lista = listPalavroes(jid);
  const set = new Set(lista);
  _cache.set(jid, { set, ts: agora });
  return set;
}

// Invalida cache quando admin adiciona/remove palavra (chame de fora se necessário)
function invalidarCachePalavrao(jid) {
  if (jid) _cache.delete(jid);
  else _cache.clear();
}

async function checkAntiPalavrao(ctx) {
  if (!ctx.eGrupo || !ctx.texto) return false;
  if (ctx.eDono || ctx.eAdminBot) return false;
  const set = getPalavroes(ctx.jid);
  if (!set.size) return false;
  const txt = ctx.texto.toLowerCase();
  let achou = null;
  for (const p of set) {
    if (txt.includes(p)) { achou = p; break; }
  }
  if (!achou) return false;
  await aplicarPunicao(ctx, "adv", `Palavra proibida: ${achou}`, "ANTI-PALAVRÃO");
  return true;
}

export { checkAntiPalavrao, invalidarCachePalavrao };
