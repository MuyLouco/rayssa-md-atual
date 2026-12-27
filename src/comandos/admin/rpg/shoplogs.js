import { buildLogsCommand } from "../../../rpg/utils/logsCommand.js";

export default buildLogsCommand({
  nome: "shoplogs",
  title: "LOGS — COMPRAS (LOJA/MERCADO NEGRO/OFICINA)",
  emoji: "🛒",
  filterKinds: ["finance"],
  filterTypes: ["loja_ferramenta", "loja_defesa", "loja_caixa", "caixa", "caixa_perda", "mercado_negro", "oficina_reparo", "oficina_upgrade"],
});
