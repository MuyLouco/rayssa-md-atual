// RAY CITY — renda passiva e gestão por contratos da Rayssa.
// O trabalho offline é calculado localmente; a IA é usada nas conversas e decisões solicitadas pelo jogador.

export const FARM_CROPS = [
  {
    key: "milho", name: "Milho", emoji: "🌽", aliases: ["milho"],
    unlockLevel: 1, seedPrice: 130, cycleMinutes: 30,
    yieldMin: 3, yieldMax: 5, baseSellPrice: 85,
  },
  {
    key: "trigo", name: "Trigo", emoji: "🌾", aliases: ["trigo"],
    unlockLevel: 2, seedPrice: 240, cycleMinutes: 45,
    yieldMin: 4, yieldMax: 6, baseSellPrice: 115,
  },
  {
    key: "morango", name: "Morango", emoji: "🍓", aliases: ["morango", "morangos"],
    unlockLevel: 4, seedPrice: 520, cycleMinutes: 75,
    yieldMin: 4, yieldMax: 7, baseSellPrice: 185,
  },
  {
    key: "cafe", name: "Café", emoji: "☕", aliases: ["cafe", "café"],
    unlockLevel: 6, seedPrice: 900, cycleMinutes: 120,
    yieldMin: 5, yieldMax: 8, baseSellPrice: 270,
  },
];

export const FARM_CONFIG = {
  buyPrice: 35_000,
  requiredPlayerLevel: 3,
  maxLevel: 8,
  baseWarehouseCapacity: 120,
  warehousePerLevel: 70,
  basePlots: 2,
  plotsPerLevel: 1,
  maxPlots: 9,
  defaultAutoSellPct: 70,
  maxAutoSellPct: 80,
  marketMinFactor: 0.84,
  marketMaxFactor: 1.22,
  marketDecisionFactor: 1.17,
  upgrades: [0, 22_000, 36_000, 58_000, 92_000, 140_000, 210_000, 305_000],
};

// Planos curtos de propósito: a gerente não é uma automação de dias inteiros.
export const MANAGER_PLANS = [
  { hours: 1, price: 700 },
  { hours: 3, price: 1_800 },
  { hours: 6, price: 3_000 },
];

// Mantido por compatibilidade com partes antigas da V10. Nesta fase não há
// perfis automáticos diferentes: toda decisão relevante continua com o usuário.
export const MANAGER_PROFILES = {
  operacional: { key: "operacional", name: "Operacional" },
  conservador: { key: "operacional", name: "Operacional" },
  equilibrado: { key: "operacional", name: "Operacional" },
  agressivo: { key: "operacional", name: "Operacional" },
};

export const COMPANY_TYPES = [
  { key: "mercado", name: "Mercadinho", level: 3, price: 28_000, grossPerHour: 820, operatingPct: 38, emoji: "🛒" },
  { key: "oficina", name: "Oficina", level: 8, price: 72_000, grossPerHour: 1_900, operatingPct: 42, emoji: "🛠️" },
  { key: "transportadora", name: "Transportadora", level: 15, price: 155_000, grossPerHour: 4_100, operatingPct: 46, emoji: "🚚" },
  { key: "tech", name: "Tech Lab", level: 25, price: 310_000, grossPerHour: 8_200, operatingPct: 50, emoji: "💻" },
];

export const COMPANY_CONFIG = {
  maxLevel: 8,
  cycleMinutes: 60,
  manualOfflineCapHours: 24,
};

function norm(v) {
  return String(v || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}

export function cropByQuery(q) {
  const raw = norm(q);
  if (!raw) return null;
  if (/^\d+$/.test(raw)) return FARM_CROPS[Number(raw) - 1] || null;
  return FARM_CROPS.find((x) => [x.key, x.name, ...(x.aliases || [])].map(norm).includes(raw)) || null;
}

export function companyByQuery(q) {
  const raw = norm(q);
  if (/^\d+$/.test(raw)) return COMPANY_TYPES[Number(raw) - 1] || null;
  return COMPANY_TYPES.find((x) => x.key === raw || norm(x.name).includes(raw)) || null;
}

export function managerPlanByHours(hours) {
  const h = Number(hours);
  return MANAGER_PLANS.find((x) => x.hours === h) || null;
}

// Alias legado: evita quebrar import antigo caso algum arquivo esquecido ainda use.
export function managerPlanByDays(value) {
  return managerPlanByHours(value);
}

export function farmWarehouseCapacity(farm) {
  const level = Math.max(1, Number(farm?.level || 1));
  return FARM_CONFIG.baseWarehouseCapacity + (level - 1) * FARM_CONFIG.warehousePerLevel;
}

export function farmPlotCapacity(farm) {
  const level = Math.max(1, Number(farm?.level || 1));
  return Math.min(FARM_CONFIG.maxPlots, FARM_CONFIG.basePlots + (level - 1) * FARM_CONFIG.plotsPerLevel);
}

export function companyUpgradeCost(company) {
  if (!company?.active) return 0;
  const def = COMPANY_TYPES.find((x) => x.key === company.type);
  if (!def) return 0;
  const level = Math.max(1, Number(company.level || 1));
  if (level >= COMPANY_CONFIG.maxLevel) return 0;
  return Math.floor(def.price * 0.48 * Math.pow(level, 1.22));
}

export function farmUpgradeCost(farm) {
  if (!farm?.active) return 0;
  const level = Math.max(1, Number(farm.level || 1));
  if (level >= FARM_CONFIG.maxLevel) return 0;
  return FARM_CONFIG.upgrades[level] || 0;
}
