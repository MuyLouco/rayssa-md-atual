
const NOVIDADE = {
  versao: "v3.5.0",
  adicionado: [
    "Aluguel — modo DONO: !addrent 1d / 0d (∞) dentro do grupo",
    "Aluguel — !listrent abre single_select: clientes / dono",
    "Aluguel — !verlink <índice> mostra link do grupo",
    "Aluguel — !delrent aceita índice escopado (c1 / d1)",
    "Painel/banner do host compactado (Ray MD)",
  ],
  corrigido: [
    "Erro crítico em todos os comandos de aluguel (função _now ausente)",
    "Concordância gramatical: 'a Rayssa' (feminino) em todas as strings",
  ],
  melhorado: [
    "Schema do aluguel com coluna `dono` (migração automática)",
    "listrent separa clientes × dono com ordenação consistente",
  ],
};
export { NOVIDADE };
