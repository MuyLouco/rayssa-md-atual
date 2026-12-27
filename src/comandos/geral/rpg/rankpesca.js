import { buildActivityRankCommand } from "../../../rpg/utils/activityRankCommand.js";

export default {
  nome: "rankpesca",
  aliases: [],
  soGrupo: true,
  executar: buildActivityRankCommand("fishing", { emoji: "🎣", title: "RANKING — PESCA" }),
};
