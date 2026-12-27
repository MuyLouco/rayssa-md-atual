// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/rpg/minerar.js
//   !minerar — F2.003 (Sistema de Mineração)
// ════════════════════════════════════════════════════════

import { buildActivityCommand } from "../../../rpg/utils/activityCommand.js";
import { MINING_PHRASES } from "../../../rpg/phrases/mining.js";

export default {
  nome: "minerar",
  aliases: ["mineracao", "mina"],
  soGrupo: true,
  executar: buildActivityCommand("mining", MINING_PHRASES, {
    emoji: "⛏️",
    title: "MINERAÇÃO",
    comando: "minerar",
  }),
};
