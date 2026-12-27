import { getAnti, hasAntilink } from "../banco/db.js";
import { aplicarPunicao } from "../ajudantes/anti_helpers.js";
import { linkEstaLiberado } from "../sistemas/link_liberado.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — filtros/antilink.js                     \\
//   Bloqueia URLs gerais e links de grupo do WhatsApp.    \\
// ════════════════════════════════════════════════════════ \\




const LINK_REGEX    = /(https?:\/\/|www\.|whatsapp\.com\/)/i;
const LINK_GP_REGEX = /chat\.whatsapp\.com\/[A-Za-z0-9]+/i;

// URLs gerais
async function checkAntilink(ctx) {
  if (!ctx.eGrupo) return false;
  if (ctx.eDono || ctx.eAdminBot) return false;
  if (!ctx.texto || !LINK_REGEX.test(ctx.texto)) return false;

  const modo  = getAnti(ctx.jid, "link");
  const ativo = (modo && modo !== "off") || hasAntilink(ctx.jid);
  if (!ativo) return false;

  // Checa se todos os links da mensagem são de domínios liberados
  if (linkEstaLiberado(ctx.jid, ctx.texto)) return false;

  const m = (modo && modo !== "off") ? modo : "ban"; // legado
  await aplicarPunicao(ctx, m, "Envio de link.", "ANTI-LINK");
  return true;
}

// chat.whatsapp.com/...
async function checkAntilinkGp(ctx) {
  if (!ctx.eGrupo) return false;
  if (ctx.eDono || ctx.eAdminBot) return false;
  if (!ctx.texto || !LINK_GP_REGEX.test(ctx.texto)) return false;

  const modo = getAnti(ctx.jid, "linkgp");
  if (modo === "off") return false;
  await aplicarPunicao(ctx, modo, "Link de grupo do WhatsApp.", "ANTI-LINK GRUPO");
  return true;
}

export { checkAntilink, checkAntilinkGp };
