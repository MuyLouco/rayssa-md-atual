import { buildLogsCommand } from "../../../rpg/utils/logsCommand.js";

export default buildLogsCommand({
  nome: "moneylogs",
  title: "LOGS — MOVIMENTAÇÕES FINANCEIRAS",
  emoji: "💰",
  filterKinds: ["finance"],
});
