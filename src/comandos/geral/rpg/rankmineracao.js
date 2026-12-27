import { buildActivityRankCommand } from "../../../rpg/utils/activityRankCommand.js";

export default {
  nome: "rankmineracao",
  aliases: ["rankminerar"],
  soGrupo: true,
  executar: buildActivityRankCommand("mining", { emoji: "⛏️", title: "RANKING — MINERAÇÃO" }),
};
