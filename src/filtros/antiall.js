import { getAnti } from "../banco/db.js";
import { aplicarPunicao } from "../ajudantes/anti_helpers.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — filtros/antiall.js                       \\
//   Detecta uso do @all / mentionAll por não-admins       \\
//   e bane o usuário automaticamente.                     \\
// ════════════════════════════════════════════════════════ \\




async function checkAntiAll(ctx) {
  if (!ctx.eGrupo) return false;

  // Imune: dono/admin do bot ou admin do grupo
  if (ctx.eDono || ctx.eAdminBot || ctx.eAdminGrupo) return false;

  // Verifica se o anti-all está ativo para o grupo
  const modo = getAnti(ctx.jid, "all");
  if (!modo || modo === "off") return false;

  // Detecta mentionAll nativo ou texto @all/@todos
  const msgRaw   = ctx.msg?.message || {};
  const extText  = msgRaw?.extendedTextMessage;
  const temMentionAllNativo = !!(extText?.contextInfo?.mentionAll);

  // Fallback: texto contém @all
  const temTextoAll = !!(ctx.texto && /@all\b/i.test(ctx.texto));

  if (!temMentionAllNativo && !temTextoAll) return false;

  await aplicarPunicao(ctx, modo, "Uso não autorizado do @all.", "ANTI-ALL");
  return true;
}

export { checkAntiAll };
