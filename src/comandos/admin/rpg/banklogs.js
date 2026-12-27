import { buildLogsCommand } from "../../../rpg/utils/logsCommand.js";

export default buildLogsCommand({
  nome: "banklogs",
  title: "LOGS — BANCO (DEPÓSITOS/SAQUES/FIANÇAS)",
  emoji: "🏦",
  filterKinds: ["finance"],
  filterTypes: ["deposito", "saque", "fianca"],
});
