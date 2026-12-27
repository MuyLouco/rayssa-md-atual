// Configuração central da RAY CITY.
// Loja, inventário, oficina e atividades leem os valores daqui.

export const RAYCITY_BANK_FEES = { depositPct: 1, withdrawPct: 2, pixPct: 3 };

export const RAYCITY_BACKPACKS = [
  { key:"inicial", name:"Mochila Inicial", aliases:["inicial"], price:0, capacityKg:15, requiredLevel:1 },
  { key:"escolar", name:"Mochila Escolar", aliases:["mochila escolar","escolar"], price:4_000, capacityKg:25, requiredLevel:3 },
  { key:"reforcada", name:"Mochila Reforçada", aliases:["mochila reforcada","mochila reforçada","reforcada","reforçada"], price:12_000, capacityKg:40, requiredLevel:7 },
  { key:"trilha", name:"Mochila de Trilha", aliases:["mochila trilha","trilha"], price:30_000, capacityKg:60, requiredLevel:12 },
  { key:"carga", name:"Mochila de Carga", aliases:["mochila carga","mochila de carga","carga"], price:65_000, capacityKg:85, requiredLevel:18 },
  { key:"expedicionaria", name:"Mochila Expedicionária", aliases:["mochila expedicionaria","mochila expedicionária","expedicionaria","expedicionária"], price:120_000, capacityKg:115, requiredLevel:25 },
  { key:"cargueira_city", name:"Cargueira da City", aliases:["cargueira city","cargueira da city","cargueira"], price:220_000, capacityKg:150, requiredLevel:35 },
];

export const RAYCITY_FOODS = [
  { key:"bala", name:"Bala", aliases:["bala","balas"], price:80, weightKg:0.1, fatigueMin:0, fatigueMax:0, hungerMin:3, hungerMax:5 },
  { key:"pao_queijo", name:"Pão de Queijo", aliases:["pao de queijo","pão de queijo"], price:180, weightKg:0.2, fatigueMin:0, fatigueMax:1, hungerMin:9, hungerMax:11 },
  { key:"coxinha", name:"Coxinha", aliases:["coxinha","coxinhas"], price:350, weightKg:0.4, fatigueMin:0, fatigueMax:2, hungerMin:16, hungerMax:20 },
  { key:"x_burguer", name:"X-Burguer", aliases:["x burguer","x-burguer","hamburguer","hambúrguer"], price:750, weightKg:0.7, fatigueMin:1, fatigueMax:3, hungerMin:28, hungerMax:32, effect:{ type:"hunger_saver", reductionPct:10, minutes:10 } },
  { key:"marmita", name:"Marmita", aliases:["marmita","marmitas"], price:1400, weightKg:1.2, fatigueMin:3, fatigueMax:6, hungerMin:45, hungerMax:51, effect:{ type:"hunger_saver", reductionPct:25, minutes:20 } },
  { key:"prato_completo", name:"Prato Completo", aliases:["prato completo","prato"], price:2500, weightKg:1.6, fatigueMin:6, fatigueMax:10, hungerMin:67, hungerMax:73, effect:{ type:"hunger_saver", reductionPct:35, minutes:30 } },
  { key:"cafe", name:"Café", aliases:["cafe","café"], price:400, weightKg:0.3, fatigueMin:20, fatigueMax:24, hungerMin:1, hungerMax:3 },
  { key:"energetico", name:"Energético", aliases:["energetico","energético"], price:900, weightKg:0.4, fatigueMin:35, fatigueMax:41, hungerMin:0, hungerMax:0, effect:{ type:"energy_saver", reductionPct:25, minutes:15 } },
  { key:"vitamina", name:"Vitamina", aliases:["vitamina"], price:650, weightKg:0.5, fatigueMin:16, fatigueMax:20, hungerMin:10, hungerMax:14 },
  { key:"acai", name:"Açaí", aliases:["acai","açai","açaí","acais"], price:1000, weightKg:0.7, fatigueMin:20, fatigueMax:24, hungerMin:23, hungerMax:27 },
  { key:"cafe_manha", name:"Café da Manhã", aliases:["cafe da manha","café da manhã","cafe da manhã"], price:1600, weightKg:1.0, fatigueMin:16, fatigueMax:20, hungerMin:38, hungerMax:42, effect:{ type:"hunger_saver", reductionPct:20, minutes:20 } },
];

export const RAYCITY_TOOL_ITEMS = [

  { key: "vara_bambu", type: "fishingRod", tier: "bambu", rank: 1, name: "Vara de Bambu", aliases: ["vara bambu", "vara de bambu"], price: 400, weightKg: 3 },
  { key: "vara_madeira", type: "fishingRod", tier: "madeira", rank: 2, name: "Vara de Madeira", aliases: ["vara madeira", "vara de madeira"], price: 1_200, weightKg: 3.2 },
  { key: "vara_fibra", type: "fishingRod", tier: "fibra", rank: 3, name: "Vara de Fibra", aliases: ["vara fibra", "vara de fibra"], price: 4_000, weightKg: 3.4 },
  { key: "vara_telescopica", type: "fishingRod", tier: "telescopica", rank: 4, name: "Vara Telescópica", aliases: ["vara telescópica"], price: 9_000, weightKg: 3.6 },
  { key: "vara_carbono", type: "fishingRod", tier: "carbono", rank: 5, name: "Vara de Carbono", aliases: ["vara carbono", "vara de carbono"], price: 19_000, weightKg: 3.8 },
  { key: "vara_grafite", type: "fishingRod", tier: "grafite", rank: 6, name: "Vara de Grafite", aliases: ["vara grafite", "vara de grafite"], price: 35_000, weightKg: 4 },
  { key: "vara_reforcada", type: "fishingRod", tier: "reforcada", rank: 7, name: "Vara Reforçada", aliases: ["vara reforçada"], price: 58_000, weightKg: 4.2 },
  { key: "vara_oceanica", type: "fishingRod", tier: "oceanica", rank: 8, name: "Vara Oceânica", aliases: ["vara oceânica"], price: 90_000, weightKg: 4.5 },
  { key: "vara_praia", type: "fishingRod", tier: "praia", rank: 9, name: "Vara de Praia", aliases: ["vara praia", "vara de praia"], price: 140_000, weightKg: 4.8 },
  { key: "vara_alto_mar", type: "fishingRod", tier: "alto_mar", rank: 10, name: "Vara de Alto Mar", aliases: ["vara alto mar", "vara de alto mar"], price: 200_000, weightKg: 5 },
  { key: "molinete_pesado", type: "fishingRod", tier: "molinete_pesado", rank: 11, name: "Molinete Pesado", aliases: ["molinete pesado"], price: 285_000, weightKg: 5.5 },
  { key: "kit_oceanico", type: "fishingRod", tier: "kit_oceanico", rank: 12, name: "Kit Oceânico", aliases: ["kit oceânico"], price: 420_000, weightKg: 6 },
  { key: "conjunto_alto_mar", type: "fishingRod", tier: "conjunto_alto_mar", rank: 13, name: "Conjunto de Alto Mar", aliases: ["conjunto alto mar", "conjunto de alto mar"], price: 650_000, weightKg: 6.5 },
  { key: "conjunto_pesca_pesada", type: "fishingRod", tier: "conjunto_pesca_pesada", rank: 14, name: "Conjunto de Pesca Pesada", aliases: ["conjunto pesca pesada", "conjunto de pesca pesada"], price: 950_000, weightKg: 7 },
  { key: "picareta_velha", type: "pickaxe", tier: "velha", rank: 1, name: "Picareta Velha", aliases: ["picareta velha"], price: 500, weightKg: 6.5 },
  { key: "picareta_pedra", type: "pickaxe", tier: "pedra", rank: 2, name: "Picareta de Pedra", aliases: ["picareta pedra", "picareta de pedra"], price: 1_500, weightKg: 7 },
  { key: "picareta_ferro", type: "pickaxe", tier: "ferro", rank: 3, name: "Picareta de Ferro", aliases: ["picareta ferro", "picareta de ferro"], price: 5_000, weightKg: 7.5 },
  { key: "picareta_bronze", type: "pickaxe", tier: "bronze", rank: 4, name: "Picareta de Bronze", aliases: ["picareta bronze", "picareta de bronze"], price: 12_000, weightKg: 8 },
  { key: "picareta_aco", type: "pickaxe", tier: "aco", rank: 5, name: "Picareta de Aço", aliases: ["picareta aço", "picareta de aço"], price: 25_000, weightKg: 8.5 },
  { key: "picareta_prata", type: "pickaxe", tier: "prata", rank: 6, name: "Picareta de Prata", aliases: ["picareta prata", "picareta de prata"], price: 45_000, weightKg: 9 },
  { key: "picareta_reforcada", type: "pickaxe", tier: "reforcada", rank: 7, name: "Picareta Reforçada", aliases: ["picareta reforçada"], price: 75_000, weightKg: 9.5 },
  { key: "picareta_carbono", type: "pickaxe", tier: "carbono", rank: 8, name: "Picareta de Carbono", aliases: ["picareta carbono", "picareta de carbono"], price: 115_000, weightKg: 10 },
  { key: "picareta_titanio", type: "pickaxe", tier: "titanio", rank: 9, name: "Picareta de Titânio", aliases: ["picareta titânio", "picareta de titânio"], price: 175_000, weightKg: 10.5 },
  { key: "martelete_leve", type: "pickaxe", tier: "martelete_leve", rank: 10, name: "Martelete Leve", aliases: ["martelete leve"], price: 250_000, weightKg: 11 },
  { key: "martelete", type: "pickaxe", tier: "martelete", rank: 11, name: "Martelete Portátil", aliases: ["martelete portátil"], price: 350_000, weightKg: 11.5 },
  { key: "martelete_industrial", type: "pickaxe", tier: "martelete_industrial", rank: 12, name: "Martelete Industrial", aliases: ["martelete industrial"], price: 525_000, weightKg: 12 },
  { key: "perfurador_industrial", type: "pickaxe", tier: "perfurador_industrial", rank: 13, name: "Perfurador Industrial", aliases: ["perfurador industrial"], price: 800_000, weightKg: 12.5 },
  { key: "perfurador_pesado", type: "pickaxe", tier: "perfurador_pesado", rank: 14, name: "Perfurador Pesado", aliases: ["perfurador pesado"], price: 1_200_000, weightKg: 13 },
  { key: "machado_velho", type: "axe", tier: "velho", rank: 1, name: "Machado Velho", aliases: ["machado velho"], price: 300, weightKg: 6 },
  { key: "machado_pedra", type: "axe", tier: "pedra", rank: 2, name: "Machado de Pedra", aliases: ["machado pedra", "machado de pedra"], price: 900, weightKg: 6.3 },
  { key: "machado_ferro", type: "axe", tier: "ferro", rank: 3, name: "Machado de Ferro", aliases: ["machado ferro", "machado de ferro"], price: 3_000, weightKg: 6.6 },
  { key: "machado_bronze", type: "axe", tier: "bronze", rank: 4, name: "Machado de Bronze", aliases: ["machado bronze", "machado de bronze"], price: 7_000, weightKg: 7 },
  { key: "machado_aco", type: "axe", tier: "aco", rank: 5, name: "Machado de Aço", aliases: ["machado aço", "machado de aço"], price: 14_000, weightKg: 7.4 },
  { key: "machado_corte", type: "axe", tier: "corte", rank: 6, name: "Machado de Corte", aliases: ["machado corte", "machado de corte"], price: 25_000, weightKg: 7.8 },
  { key: "machado_reforcado", type: "axe", tier: "reforcado", rank: 7, name: "Machado Reforçado", aliases: ["machado reforçado"], price: 42_000, weightKg: 8.2 },
  { key: "machado_florestal", type: "axe", tier: "florestal", rank: 8, name: "Machado Florestal", aliases: ["machado florestal"], price: 65_000, weightKg: 8.6 },
  { key: "motosserra_leve", type: "axe", tier: "motosserra_leve", rank: 9, name: "Motosserra Leve", aliases: ["motosserra leve"], price: 100_000, weightKg: 9 },
  { key: "motosserra", type: "axe", tier: "motosserra", rank: 10, name: "Motosserra", aliases: ["motosserra"], price: 145_000, weightKg: 9.5 },
  { key: "motosserra_profissional", type: "axe", tier: "motosserra_profissional", rank: 11, name: "Motosserra Profissional", aliases: ["motosserra profissional"], price: 205_000, weightKg: 10 },
  { key: "motosserra_pesada", type: "axe", tier: "motosserra_pesada", rank: 12, name: "Motosserra Pesada", aliases: ["motosserra pesada"], price: 300_000, weightKg: 10.5 },
  { key: "motosserra_industrial", type: "axe", tier: "motosserra_industrial", rank: 13, name: "Motosserra Industrial", aliases: ["motosserra industrial"], price: 465_000, weightKg: 11 },
  { key: "cortador_florestal", type: "axe", tier: "cortador_florestal", rank: 14, name: "Cortador Florestal", aliases: ["cortador florestal"], price: 700_000, weightKg: 12 },
];

export const RAYCITY_SHOP_CATEGORIES = [
  { key: "alimentos", aliases: ["alimento","comida","comidas","foods"], title: "ALIMENTOS", emoji: "🍔", items: RAYCITY_FOODS },
  { key: "mochilas", aliases: ["mochila","backpack","backpacks"], title: "MOCHILAS", emoji: "🎒", items: RAYCITY_BACKPACKS.filter((i) => i.price > 0) },
  { key: "pesca", aliases: ["pescar","vara","varas","fishing"], title: "PESCA", emoji: "🎣", items: RAYCITY_TOOL_ITEMS.filter((i) => i.type === "fishingRod") },
  { key: "mineracao", aliases: ["mineração","minerar","picareta","picaretas","mining"], title: "MINERAÇÃO", emoji: "⛏️", items: RAYCITY_TOOL_ITEMS.filter((i) => i.type === "pickaxe") },
  { key: "lenha", aliases: ["lenhar","machado","machados","woodcutting"], title: "LENHA", emoji: "🪓", items: RAYCITY_TOOL_ITEMS.filter((i) => i.type === "axe") },
];

function normalizeItemName(value) {
  return String(value || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
}

export function formatRayGold(value) {
  const n = Math.floor(Number(value) || 0);
  return `R$ ${n.toLocaleString("pt-BR")} Gold`;
}

export function findRayCityShopItem(query) {
  const normalized = normalizeItemName(query);
  if (!normalized) return null;
  const all = [...RAYCITY_FOODS, ...RAYCITY_BACKPACKS, ...RAYCITY_TOOL_ITEMS];
  return all.find((item) => {
    const names = [item.name, item.key, ...(item.aliases || [])].map(normalizeItemName);
    return names.includes(normalized);
  }) || null;
}

export function findRayCityCategory(query) {
  const normalized = normalizeItemName(query);
  return RAYCITY_SHOP_CATEGORIES.find((cat) =>
    [cat.key, cat.title, ...(cat.aliases || [])].map(normalizeItemName).includes(normalized)
  ) || null;
}

export function getRayCityToolItem(type, tier) {
  return RAYCITY_TOOL_ITEMS.find((i) => i.type === type && i.tier === tier) || null;
}

export function rayProgressBar(current, total, size = 10) {
  const safeTotal = Math.max(1, Number(total) || 1);
  const ratio = Math.max(0, Math.min(1, (Number(current) || 0) / safeTotal));
  const filled = Math.round(ratio * size);
  return `${"▰".repeat(filled)}${"▱".repeat(size - filled)}`;
}

export default { RAYCITY_BANK_FEES, RAYCITY_BACKPACKS, RAYCITY_FOODS, RAYCITY_TOOL_ITEMS, RAYCITY_SHOP_CATEGORIES, formatRayGold, findRayCityShopItem, findRayCityCategory, getRayCityToolItem, rayProgressBar };
