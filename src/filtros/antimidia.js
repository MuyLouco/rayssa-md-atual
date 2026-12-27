import { getAnti } from "../banco/db.js";
import { aplicarPunicao } from "../ajudantes/anti_helpers.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — filtros/antimidia.js                    \\
//   Bloqueia mídia/contato/localização conforme config.   \\
// ════════════════════════════════════════════════════════ \\




async function checkAntiMidia(ctx) {
  if (!ctx.eGrupo) return false;
  if (ctx.eDono || ctx.eAdminBot) return false;

  const mapa = {
    imagem:      ctx.eFoto,
    video:       ctx.eVideo,
    audio:       ctx.eAudio,
    figurinha:   ctx.eFigurinha,
    documento:   ctx.eDocumento,
    contato:     ctx.tipoMsg === "contato",
    localizacao: ctx.tipoMsg === "localizacao",
    payment:     ctx.intel?.classified?.flags?.payment === true,
  };

  for (const tipo of Object.keys(mapa)) {
    if (!mapa[tipo]) continue;
    const modo = getAnti(ctx.jid, tipo);
    if (modo === "off") continue;
    await aplicarPunicao(ctx, modo, `Envio de ${tipo} bloqueado.`, `ANTI-${tipo.toUpperCase()}`);
    return true;
  }
  return false;
}

export { checkAntiMidia };
