import {
  RAYCITY_BANK_FEES,
  RAYCITY_TOOL_ITEMS,
  RAYCITY_BACKPACKS,
  RAYCITY_FOODS,
  formatRayGold,
} from "../config/raycity.config.js";
import { FARM_CONFIG, FARM_CROPS, COMPANY_TYPES } from "../config/passive.config.js";
import { INVESTMENT_PLANS } from "../config/investments.config.js";
import { SERVICE_DEFS } from "../services/rayssaManagementService.js";

const norm = (v) => String(v || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

function toolsResumo(type) {
  return RAYCITY_TOOL_ITEMS
    .filter((x) => x.type === type)
    .slice(0, 14)
    .map((x) => `${x.name}=${formatRayGold(x.price)}`)
    .join("; ");
}

const SECTIONS = [
  {
    id: "base",
    keys: ["ray city", "rpg", "menu", "cidade", "ajuda", "comando"],
    text: (p) => `RAY CITY é o RPG do grupo. Menu principal: ${p}menurpg. Ações: ${p}trabalhar, ${p}minerar, ${p}pescar, ${p}lenhar, ${p}explorar. Perfil e progresso: ${p}perfil, ${p}status, ${p}missoes, ${p}conquistas, ${p}rankrpg.`,
  },
  {
    id: "shop",
    keys: ["loja", "comprar", "picareta", "vara", "machado", "mochila", "alimento", "comida", "ferramenta"],
    text: (p) => `LOJA: ${p}loja abre categorias. Picaretas: ${p}loja mineracao; compra por número dentro da categoria ou por nome, ex. ${p}loja picareta ferro. Varas: ${p}loja pesca. Machados: ${p}loja lenha. Alimentos: ${p}loja alimentos. Mochilas: ${p}loja mochilas. Picaretas disponíveis: ${toolsResumo("pickaxe")}.`,
  },
  {
    id: "earn",
    keys: ["ganhar dinheiro", "ganhar gold", "grana", "renda", "lucro", "ficar rico", "farmar dinheiro", "como ganhar"],
    text: (p) => `GANHAR GOLD: para dinheiro rápido use ${p}trabalhar e as profissões (${p}minerar, ${p}pescar, ${p}lenhar, ${p}explorar) de acordo com suas ferramentas. ${p}diario dá recompensa periódica. Para crescer sem ficar o dia todo online, Fazenda e Empresa geram produção/renda ao longo do tempo; Investimentos usam Gold do banco e têm prazo/risco do próprio RAY CITY. A melhor rota depende do nível, saldo e equipamentos do jogador — recomende usando o ESTADO_REAL.`,
  },
  {
    id: "bank",
    keys: ["dinheiro", "gold", "saldo", "carteira", "banco", "pix", "deposit", "sacar", "saque", "finance"],
    text: (p) => `ECONOMIA: carteira e banco são separados. ${p}saldorpg mostra ambos. ${p}depositar <valor> envia carteira→banco; ${p}sacar <valor> envia banco→carteira; ${p}pix @pessoa <valor> transfere Gold. Taxas atuais: depósito ${RAYCITY_BANK_FEES.depositPct}%, saque ${RAYCITY_BANK_FEES.withdrawPct}%, Pix ${RAYCITY_BANK_FEES.pixPct}%. O contrato Financeiro da Rayssa organiza caixa/banco dentro das regras definidas pelo jogador.`,
  },
  {
    id: "farm",
    keys: ["fazenda", "farm", "semente", "canteiro", "armaz", "milho", "trigo", "morango", "cafe", "colheita", "plantar"],
    text: (p) => `FAZENDA: custa ${formatRayGold(FARM_CONFIG.buyPrice)} e exige nível ${FARM_CONFIG.requiredPlayerLevel}. ${p}fazenda comprar; ${p}fazenda sementes mostra culturas; ${p}fazenda abastecer milho 30 compra sementes; ${p}fazenda plantar milho 2 planta; ${p}fazenda colher colhe; ${p}fazenda vender milho tudo vende; ${p}fazenda melhorar faz upgrade. A fazenda tem armazém e canteiros limitados e não produz sem insumos. Culturas: ${FARM_CROPS.map((c) => `${c.emoji}${c.name}(Nv.${c.unlockLevel}, ${c.cycleMinutes}min)`).join("; ")}.`,
  },
  {
    id: "company",
    keys: ["empresa", "negocio", "mercadinho", "oficina", "transportadora", "tech lab"],
    text: (p) => `EMPRESA: ${p}empresa mostra opções; ${p}empresa abrir <número/nome>; ${p}empresa caixa coleta; ${p}empresa melhorar faz upgrade. Tipos: ${COMPANY_TYPES.map((c) => `${c.emoji}${c.name}=Nv.${c.level}/${formatRayGold(c.price)}`).join("; ")}. O contrato Patrimônio da Rayssa pode administrar caixa e melhorias quando houver autorização.`,
  },
  {
    id: "invest",
    keys: ["invest", "aplica", "renda city", "reserva city", "fundo metropolitano", "juros", "rendimento"],
    text: (p) => `INVESTIMENTOS: ${p}investimentos lista aplicações; ${p}investir mostra planos; ${p}resgatarinvestimento resgata quando vencer. Planos: ${INVESTMENT_PLANS.map((x) => `${x.name}: Nv.${x.level}, ${x.hours}h, +${x.yieldPct}%, ${formatRayGold(x.min)}–${formatRayGold(x.max)}`).join("; ")}. Contrato de Investimentos da Rayssa pode acompanhar vencimentos, resgatar e aplicar dentro do perfil, reserva e limite definidos.`,
  },
  {
    id: "manager",
    keys: ["rayssa", "gerente", "contrato", "cuidar", "cuida", "gestao", "patrimonio", "financeiro", "investimentos"],
    text: (p) => `GESTÃO RAYSSA: ${p}rayssa abre a central. Há 3 contratos independentes: Patrimônio (fazenda/empresa), Financeiro (carteira/banco) e Investimentos. Valores: Patrimônio 1h ${formatRayGold(SERVICE_DEFS.properties.plans[1])}, 3h ${formatRayGold(SERVICE_DEFS.properties.plans[3])}, 6h ${formatRayGold(SERVICE_DEFS.properties.plans[6])}; Financeiro 1h ${formatRayGold(SERVICE_DEFS.finance.plans[1])}, 3h ${formatRayGold(SERVICE_DEFS.finance.plans[3])}, 6h ${formatRayGold(SERVICE_DEFS.finance.plans[6])}; Investimentos 1h ${formatRayGold(SERVICE_DEFS.investments.plans[1])}, 3h ${formatRayGold(SERVICE_DEFS.investments.plans[3])}, 6h ${formatRayGold(SERVICE_DEFS.investments.plans[6])}. Para contratar: ${p}rayssa contratar patrimonio 3h; ${p}rayssa contratar financeiro 3h; ${p}rayssa contratar investimentos 3h. Sem contrato, Rayssa explica o RPG e mostra informações, mas não executa ações administrativas daquela área.`,
  },
  {
    id: "workshop",
    keys: ["oficina", "reparar", "manutencao", "melhorar ferramenta", "durabilidade", "vender ferramenta"],
    text: (p) => `OFICINA: ${p}oficina mostra ferramentas e opções. Dá para reparar, vender e melhorar equipamentos; reparo não é necessário em 100% e operações de custo usam confirmação quando aplicável.`,
  },
  {
    id: "needs",
    keys: ["fome", "energia", "cansaco", "cansaço", "descansar", "hotel", "usar alimento"],
    text: (p) => `FOME/ENERGIA: caem de forma variável conforme ações. ${p}perfil/${p}status mostram barras. Comida em ${p}loja alimentos e uso em ${p}usar <alimento>. ${p}descansar e ${p}hotel ajudam na recuperação conforme as regras da City.`,
  },
  {
    id: "crime",
    keys: ["roubo", "roubar", "protecao", "crime"],
    text: (p) => `CRIME: ${p}roubar <alvo> tenta roubo da carteira, nunca do banco. Iniciantes possuem proteção; entrar no crime pode remover essa proteção. ${p}protecao mostra/gerencia proteções e ${p}rankroubo mostra ranking.`,
  },
];

function buildRpgKnowledge(question, prefix = "#", { maxRelevant = 2 } = {}) {
  const t = norm(question);
  const scored = SECTIONS.map((s) => ({
    s,
    score: s.keys.reduce((acc, k) => acc + (t.includes(norm(k)) ? 2 : 0), 0),
  })).sort((a, b) => b.score - a.score);

  const selected = [];
  const base = SECTIONS.find((x) => x.id === "base");
  if (base) selected.push(base);

  let relevantes = 0;
  for (const { s, score } of scored) {
    if (s.id === "base" || score <= 0) continue;
    selected.push(s);
    relevantes++;
    if (relevantes >= maxRelevant) break;
  }

  if (!relevantes) {
    const manager = SECTIONS.find((x) => x.id === "manager");
    if (manager) selected.push(manager);
  }

  return selected.map((s) => `[${s.id.toUpperCase()}] ${s.text(prefix)}`).join("\n");
}

export { buildRpgKnowledge };
