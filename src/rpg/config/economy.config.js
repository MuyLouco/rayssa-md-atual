// ════════════════════════════════════════════════════════
//   RPG — config/economy.config.js
//   Baseado em F2.001 (Sistema de Economia).
//   Nenhum valor de economia deve ficar fixo dentro dos
//   comandos/serviços — tudo passa por este arquivo.
// ════════════════════════════════════════════════════════

export const economyConfig = {
  currencyName: "Gold",
  currencySymbol: "💰",

  // F2.001 §71 / §99 — nunca permitir saldo negativo.
  allowNegativeBalance: false,

  minTransaction: 1,
  maxTransaction: 5_000_000,

  // Arredondamento: sempre para baixo, valores inteiros (F2.001 §32).
  roundingMode: "floor",

  // Limite de histórico financeiro por jogador (F2.001 §20 / §94).
  financialHistoryLimit: 30,
};

export default economyConfig;
