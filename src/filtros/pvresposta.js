// ════════════════════════════════════════════════════════
//   RAYSSA MD — filtros/pvresposta.js  v3.0
//   PV: ignorado completamente. Bot não responde NADA no PV.
// ════════════════════════════════════════════════════════

async function checkPvResposta(ctx) {
  // Se não for grupo → ignora silenciosamente
  if (!ctx.eGrupo) return true;
  return false;
}

export { checkPvResposta };
