// ════════════════════════════════════════════════════════
//   RPG — config/activities.config.js
//   Tabelas oficiais de recompensa por atividade.
//   Fontes: F2.001 (parte 7), F2.002 (Trabalho), F2.003 (Mineração),
//   F2.004 (Pesca), F2.005 (Lenha), F2.006 (Roubo).
// ════════════════════════════════════════════════════════

export const activitiesConfig = {
  // ── TRABALHAR — risco baixo, sempre disponível, sem ferramenta ──
  work: {
    cooldownMinutes: 3,
    dailyLimit: 999,
    goldMin: 180,
    goldMax: 800,
    xpMin: 8,
    xpMax: 20,
    requiresTool: false,
    chances: { common: 60, good: 27, rare: 9, loss: 4 },
  },

  // ── MINERAR — depende de picareta ──
  mining: {
    cooldownMinutes: 4,
    dailyLimit: 999,
    goldMin: 150,
    goldMax: 1100,
    xpMin: 12,
    xpMax: 35,
    requiresTool: true,
    toolType: "pickaxe",
    allowZeroGold: true,
    durabilityLossEnabled: true,
    // Faixas de raridade do recurso minerado (F2.003 parte 2)
    rarity: {
      common:    { weight: 48, goldMin: 150,  goldMax: 1100,  xpMin: 0, xpMax: 0 },
      good:      { weight: 27, goldMin: 600,  goldMax: 1800,  xpMin: 0, xpMax: 0 },
      rare:      { weight: 15, goldMin: 1200, goldMax: 5500,  xpMin: 0, xpMax: 0 },
      legendary: { weight: 3,  goldMin: 5500, goldMax: 10000, xpMin: 0, xpMax: 0 },
      loss:      { weight: 7,  goldMin: 1,    goldMax: 1,     xpMin: 0, xpMax: 0 },
    },
  },

  // ── PESCAR — depende de vara, alta variação ──
  fishing: {
    cooldownMinutes: 3,
    dailyLimit: 999,
    goldMin: 120,
    goldMax: 900,
    xpMin: 10,
    xpMax: 32,
    requiresTool: true,
    toolType: "fishingRod",
    allowZeroGold: true,
    durabilityLossEnabled: true,
    chestChanceEnabled: true,
    rarity: {
      common:    { weight: 52, goldMin: 120,  goldMax: 900,  xpMin: 0, xpMax: 0 },
      good:      { weight: 27, goldMin: 500,  goldMax: 1400, xpMin: 0, xpMax: 0 },
      rare:      { weight: 13, goldMin: 1000, goldMax: 4500, xpMin: 0, xpMax: 0 },
      legendary: { weight: 2,  goldMin: 4500, goldMax: 8000, xpMin: 0, xpMax: 0 },
      loss:      { weight: 6,  goldMin: 1,    goldMax: 1,    xpMin: 0, xpMax: 0 },
    },
  },

  // ── LENHAR — depende de machado, estável ──
  woodcutting: {
    cooldownMinutes: 4,
    dailyLimit: 999,
    goldMin: 120,
    goldMax: 850,
    xpMin: 10,
    xpMax: 30,
    requiresTool: true,
    toolType: "axe",
    allowZeroGold: true,
    durabilityLossEnabled: true,
    rarity: {
      common:    { weight: 54, goldMin: 120,  goldMax: 850,  xpMin: 0, xpMax: 0 },
      good:      { weight: 26, goldMin: 500,  goldMax: 1200, xpMin: 0, xpMax: 0 },
      rare:      { weight: 12, goldMin: 900,  goldMax: 3500, xpMin: 0, xpMax: 0 },
      legendary: { weight: 2,  goldMin: 3500, goldMax: 6000, xpMin: 0, xpMax: 0 },
      loss:      { weight: 6,  goldMin: 1,    goldMax: 1,    xpMin: 0, xpMax: 0 },
    },
  },

  explore: {
    cooldownMinutes: 3,
    dailyLimit: 999,
    goldMin: 80,
    goldMax: 900,
    xpMin: 0,
    xpMax: 0,
    requiresTool: false,
    allowZeroGold: true,
    rarity: {
      common:    { weight: 45, goldMin: 80,   goldMax: 700,  xpMin: 0, xpMax: 0 },
      good:      { weight: 25, goldMin: 350,  goldMax: 1300, xpMin: 0, xpMax: 0 },
      rare:      { weight: 15, goldMin: 900,  goldMax: 4000, xpMin: 0, xpMax: 0 },
      legendary: { weight: 4,  goldMin: 4000, goldMax: 9000, xpMin: 0, xpMax: 0 },
      loss:      { weight: 11, goldMin: 1,    goldMax: 1,    xpMin: 0, xpMax: 0 },
    },
  },

  // ── ROUBAR — alto risco, sem ferramenta obrigatória ──
  robbery: {
    cooldownMinutes: 30,
    dailyLimit: 5,
    xpMin: 0,
    xpMax: 40,
    requiresTool: false,
  },
};

export default activitiesConfig;
