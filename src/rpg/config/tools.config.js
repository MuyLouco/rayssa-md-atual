// RAY CITY — configuração de ferramentas.
// A progressão é específica por atividade. Bônus e desgaste ficam silenciosos para o jogador.

export const TOOL_LEVELS = [0, 1, 2, 3, 4, 5];
export const TOOL_UPGRADE_PCTS = [8, 12, 17, 23, 30]; // total 90% do valor-base

export const TOOL_STATES = [
  { minCondition: 85, label: "Ótimo estado" },
  { minCondition: 65, label: "Bom estado" },
  { minCondition: 40, label: "Usada" },
  { minCondition: 20, label: "Gasta" },
  { minCondition: 1, label: "Muito gasta" },
  { minCondition: 0, label: "Quebrada" },
];

export const TOOL_TYPE_LABELS = {
  pickaxe: { name: "Picareta", emoji: "⛏️" },
  fishingRod: { name: "Vara", emoji: "🎣" },
  axe: { name: "Machado", emoji: "🪓" },
};

// Faixas aprovadas: 1–3 básico, 4–6 intermediário, 7–9 avançado,
// 10–12 profissional, 13–14 elite.
export function toolBand(rank = 1) {
  if (rank <= 3) return 1;
  if (rank <= 6) return 2;
  if (rank <= 9) return 3;
  if (rank <= 12) return 4;
  return 5;
}

// Desgaste em pontos percentuais de condição por uso.
// O valor real é aleatório dentro da faixa e recebe pequena variação pelo evento.
export const DURABILITY_BY_BAND = {
  1: { min: 1.5, max: 4.0 },
  2: { min: 1.0, max: 3.0 },
  3: { min: 0.7, max: 2.2 },
  4: { min: 0.4, max: 1.6 },
  5: { min: 0.2, max: 1.2 },
};

// Reparo em 0% custa aproximadamente 25% do valor-base.
// Melhoria aumenta levemente a manutenção.
export const REPAIR_MAX_PCT = 0.25;
export const REPAIR_UPGRADE_SURCHARGE_PER_LEVEL = 0.025;

export const toolsConfig = {
  TOOL_LEVELS,
  TOOL_UPGRADE_PCTS,
  TOOL_STATES,
  TOOL_TYPE_LABELS,
  DURABILITY_BY_BAND,
  REPAIR_MAX_PCT,
  REPAIR_UPGRADE_SURCHARGE_PER_LEVEL,
};

export default toolsConfig;
