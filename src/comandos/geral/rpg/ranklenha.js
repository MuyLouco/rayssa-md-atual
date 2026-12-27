import { buildActivityRankCommand } from "../../../rpg/utils/activityRankCommand.js";

export default {
  nome: "ranklenha",
  aliases: [],
  soGrupo: true,
  executar: buildActivityRankCommand("woodcutting", { emoji: "🪓", title: "RANKING — LENHA" }),
};
