// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/rpg/pescar.js
//   !pescar — F2.004 (Sistema de Pesca)
// ════════════════════════════════════════════════════════

import { buildActivityCommand } from "../../../rpg/utils/activityCommand.js";
import { FISHING_PHRASES } from "../../../rpg/phrases/fishing.js";

export default {
  nome: "pescar",
  aliases: ["pesca", "fish"],
  soGrupo: true,
  executar: buildActivityCommand("fishing", FISHING_PHRASES, {
    emoji: "🎣",
    title: "PESCA",
    comando: "pescar",
  }),
};
