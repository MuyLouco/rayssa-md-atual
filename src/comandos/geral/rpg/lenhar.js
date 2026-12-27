// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/rpg/lenhar.js
//   !lenhar — F2.005 (Sistema de Lenha)
// ════════════════════════════════════════════════════════

import { buildActivityCommand } from "../../../rpg/utils/activityCommand.js";
import { WOODCUTTING_PHRASES } from "../../../rpg/phrases/woodcutting.js";

export default {
  nome: "lenhar",
  aliases: ["lenha", "cortar"],
  soGrupo: true,
  executar: buildActivityCommand("woodcutting", WOODCUTTING_PHRASES, {
    emoji: "🪓",
    title: "LENHA",
    comando: "lenhar",
  }),
};
