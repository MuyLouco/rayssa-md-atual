import { extractNumber, getParticipantId, toJid } from "../ferramentas/utils.js";

// ════════════════════════════════════════════════════════ \\
//     RAYSSA MD v3.5 — helpers/grupo_helpers.js         \\
//   Re-exporta funções de grupo usadas no contexto        \\
//   (sem dependência circular com utils/grupo.js)         \\
// ════════════════════════════════════════════════════════ \\



function encontrarParticipante(groupMeta, numOuJid) {
  if (!groupMeta?.participants) return null;
  const target = extractNumber(String(numOuJid));
  return groupMeta.participants.find(p =>
    extractNumber(getParticipantId(p)) === target
  ) || null;
}

function resolverJidParticipante(p) {
  if (!p) return null;
  // Prioridade 1: PhoneNumber (sempre é o JID real @s.whatsapp.net)
  if (p.phoneNumber) return toJid(extractNumber(p.phoneNumber));
  
  // Prioridade 2: ID se for @s.whatsapp.net
  if (p.id?.includes("@s.whatsapp.net")) return toJid(extractNumber(p.id));

  // Prioridade 3: String bruta
  if (typeof p === "string") {
    if (p.includes("@lid")) return p;
    return toJid(extractNumber(p));
  }

  // Fallback: getParticipantId (trata LID se for a única opção)
  const id = getParticipantId(p);
  if (id.includes("@lid") && p.phoneNumber) return toJid(extractNumber(p.phoneNumber));
  return id;
}

function nomeParticipante(p) {
  if (!p) return "?";
  if (typeof p === "string") return extractNumber(p);
  return extractNumber(getParticipantId(p));
}

export { encontrarParticipante, resolverJidParticipante, nomeParticipante };
