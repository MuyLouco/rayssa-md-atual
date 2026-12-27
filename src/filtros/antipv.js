// ════════════════════════════════════════════════════════
//   RAYSSA MD — filtros/antipv.js  v3.0
//   PV: ignorado completamente. Bot não responde NADA no PV.
// ════════════════════════════════════════════════════════

async function checkAntiPv(ctx) {
  // Qualquer mensagem fora de grupo → ignora silenciosamente
  if (!ctx.eGrupo && !ctx.eCanal) return true;
  return false;
}

export { checkAntiPv };
