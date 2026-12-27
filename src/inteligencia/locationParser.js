import { unwrap } from "./messageClassifier.js";

// ════════════════════════════════════════════════════════
//   locationParser.js
//   Lê localização fixa OU ao vivo da mensagem (também
//   funciona quando vem em viewOnce/ephemeral). NÃO mantém
//   histórico — só extrai o snapshot atual.
// ════════════════════════════════════════════════════════



function parseLocation(msg) {
  const inner = unwrap(msg?.message || {});
  const fixa  = inner.locationMessage;
  const live  = inner.liveLocationMessage;

  if (live) {
    return {
      tipo: "ao_vivo",
      latitude:  live.degreesLatitude,
      longitude: live.degreesLongitude,
      precisao:  live.accuracyInMeters || null,
      duracao:   live.timeOffset || live.sequenceNumber || null,
      caption:   live.caption || null,
    };
  }
  if (fixa) {
    return {
      tipo: "fixa",
      latitude:  fixa.degreesLatitude,
      longitude: fixa.degreesLongitude,
      precisao:  fixa.accuracyInMeters || null,
      nome:      fixa.name || null,
      endereco:  fixa.address || null,
    };
  }
  return null;
}

export { parseLocation };
