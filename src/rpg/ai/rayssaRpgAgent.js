import { chamarGroq } from "../../sistemas/ia_router.js";
import { zoneClaudeHaiku, zoneGptSol } from "./zoneAgentClient.js";
import { formatarRespostaIA } from "../../sistemas/ia_format.js";
import { ensureRpgPlayer } from "../utils/guard.js";
import {
  ensurePassiveState,
  upgradeFarm,
  upgradeCompany,
  stockFarmSeeds,
  sellFarmProduce,
  collectCompany,
  farmUpgradeCost,
  companyUpgradeCost,
  compactFarmStock,
  farmNextHarvest,
  cropForFarm,
  buildReport,
} from "../services/passiveEconomyService.js";
import {
  SERVICE_DEFS,
  ensureManagementState,
  contractIsActive,
  remainingContract,
  hireService,
  setPropertyAutoSpend,
  setFinanceTarget,
  setInvestmentProfile,
  setInvestmentMax,
  setInvestmentReserve,
  buildServiceReport,
  recordServiceAction,
} from "../services/rayssaManagementService.js";
import { deposit, withdraw } from "../services/financeService.js";
import { ensureInvestmentState, invest, claimInvestment, getInvestmentPlan, maturedAmount } from "../services/investmentService.js";
import { saveData } from "../services/persistenceService.js";
import { formatRayGold } from "../config/raycity.config.js";
import { INVESTMENT_PLANS } from "../config/investments.config.js";
import { buildRpgKnowledge } from "./rpgKnowledge.js";

const activeByPlayer = new Set();
const answerCache = new Map();
const dialogMemory = new Map();
const providerCalls = [];
const CACHE_MS = 45_000;
const MEMORY_MAX = 4;
const MEMORY_TEXT_MAX = 220;
const MAX_PROMPT_CHARS = 3_600;
const GLOBAL_WINDOW_MS = 10_000;
const GLOBAL_MAX_CALLS = 4;

// Saúde dos provedores da IA do RPG. Se um provedor começar a devolver
// erro de gateway repetidamente, abrimos um pequeno circuit-breaker em vez
// de fazer o jogador esperar duas tentativas quebradas em toda mensagem.
const providerHealth = new Map();
const PROVIDER_BLOCK_MS = 5 * 60_000;
const PROVIDER_FAILS_TO_BLOCK = 2;

function providerState(name) {
  if (!providerHealth.has(name)) providerHealth.set(name, { fails: 0, blockedUntil: 0 });
  return providerHealth.get(name);
}

function providerBlocked(name, now = Date.now()) {
  const st = providerState(name);
  return st.blockedUntil > now;
}

function providerOk(name) {
  const st = providerState(name);
  st.fails = 0;
  st.blockedUntil = 0;
}

function providerFail(name) {
  const st = providerState(name);
  st.fails += 1;
  if (st.fails >= PROVIDER_FAILS_TO_BLOCK) {
    st.blockedUntil = Date.now() + PROVIDER_BLOCK_MS;
    st.fails = 0;
  }
}

async function chamarAgenteComFallback(prompt) {
  // Provedores próprios da Zone primeiro: cliente POST-first evita mandar
  // contexto grande na URL. Um provedor leve cuida da maioria das conversas;
  // o segundo é redundância. Groq fica como terceira rota independente.
  const providers = [
    { name: "zone-haiku", call: () => zoneClaudeHaiku(prompt) },
    { name: "zone-sol", call: () => zoneGptSol(prompt) },
    { name: "groq", call: () => chamarGroq(prompt, "pro") },
  ];

  const errors = [];
  for (const provider of providers) {
    if (providerBlocked(provider.name)) continue;
    try {
      const raw = await provider.call();
      if (!String(raw || "").trim()) throw new Error("resposta vazia");
      providerOk(provider.name);
      console.log(`[RAYSSA_RPG_AGENT] provider=${provider.name} ok`);
      return { raw, provider: provider.name };
    } catch (e) {
      providerFail(provider.name);
      errors.push(`${provider.name}: ${e?.message || e}`);
      console.warn(`[RAYSSA_RPG_AGENT] provider=${provider.name} falhou: ${e?.message || e}`);
    }
  }

  throw new Error(`provedores indisponíveis (${errors.join(" | ") || "circuit-breaker"})`);
}

const norm = (v) => String(v || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
const n = (v) => Number.isFinite(Number(v)) ? Number(v) : 0;


function providerSlotAvailable(now = Date.now()) {
  while (providerCalls.length && now - providerCalls[0] > GLOBAL_WINDOW_MS) providerCalls.shift();
  if (providerCalls.length >= GLOBAL_MAX_CALLS) return false;
  providerCalls.push(now);
  return true;
}

async function waitForProviderSlot(maxWaitMs = 4_000) {
  const started = Date.now();
  while (Date.now() - started <= maxWaitMs) {
    if (providerSlotAvailable()) return true;
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}

function actionExplicitlyRequested(question, tool) {
  const t = norm(question);
  const pureQuestion = /^(como|quanto|qual|quais|onde|quando|porque|por que|o que|oq)\b/.test(t) && !/\b(pode|faz|faca|faça|melhora|melhore|compra|compre|vende|venda|invista|aplique|resgata|resgate|deposita|deposite|saca|saque|contrata|contrate|cuida|gerencia|administra)\b/.test(t);
  if (pureQuestion) return false;

  const rules = {
    hire_service: /\b(contrat|cuida|cuidar|gerencia|gerenciar|administra|administrar|toma conta)\w*\b/,
    farm_upgrade: /\b(melhor|upa|upgrade)\w*\b.*\bfazend|\bfazend\w*\b.*\b(melhor|upa|upgrade)\w*\b/,
    farm_restock: /\b(abastec|repon|reposi|compr)\w*\b.*\b(semente|fazend|armaz)\w*\b/,
    farm_sell: /\b(vend|venda)\w*\b.*\b(fazend|milho|trigo|morango|cafe|produc|colheit)\w*\b/,
    set_property_budget: /\b(orcament|limite|gastar|gaste|pode gastar)\w*\b/,
    company_collect: /\b(colet|receb|pega|pegue)\w*\b.*\b(caixa|empresa)\w*\b/,
    company_upgrade: /\b(melhor|upa|upgrade)\w*\b.*\bempresa|\bempresa\w*\b.*\b(melhor|upa|upgrade)\w*\b/,
    finance_deposit: /\b(deposit|guarda|guardar|mande|manda|coloca|coloque)\w*\b.*\bbanco\b/,
    finance_withdraw: /\b(sac|retir|tira|tirar)\w*\b.*\bbanco\b/,
    set_finance_target: /\b(meta|mantenha|mantem|deixa|deixe)\b.*\bcarteira\b/,
    invest: /\b(invist|invista|aplic|aplique)\w*\b/,
    claim_matured_investments: /\b(resgat|receb)\w*\b.*\binvest|\binvest\w*\b.*\b(resgat|receb)\w*\b/,
    set_investment_profile: /\b(perfil|conservador|equilibrado|agressivo)\b.*\binvest|\binvest\w*\b.*\b(conservador|equilibrado|agressivo)\b/,
    set_investment_max: /\b(maximo|maximo|limite)\b.*\binvest|\binvest\w*\b.*\b(maximo|maximo|limite)\b/,
    set_investment_reserve: /\breserv\w*\b.*\binvest|\binvest\w*\b.*\breserv\w*\b/,
  };
  return rules[tool]?.test(t) ?? false;
}

const RPG_STRONG_HINT = /\b(rpg|ray city|gold|pix|fazend\w*|semente\w*|armaz\w*|canteir\w*|empresa\w*|patrimon\w*|invest\w*|aplicac\w*|picaret\w*|miner\w*|vara\b|pesc\w*|machad\w*|lenh\w*|loja|mochila|inventario|oficina|repar\w*|fome|energia|trabalh\w*|emprego|miss\w*|conquist\w*|rankrpg|roub\w*|protec\w*|contrat\w*|gerente|gestao|nivel|xp|daily|diario|cidade)\b/i;
const RPG_FINANCE_HINT = /\b(dinheiro|carteira|banco|saldo|financeir\w*|renda|lucro|rico|grana)\b/i;
const RPG_MANAGE_HINT = /\b(cuid\w*|gerenc\w*|administra\w*|contrat\w*|organiza\w*|invist\w*|deposit\w*|sac\w*|meta|reserva)\b/i;
const RPG_EARN_HINT = /\b(ganh\w*|faz\w*|consegu\w*|arrum\w*|farm\w*|lucr\w*|rend\w*|enriquec\w*)\b/i;

function pareceRpg(pergunta = "") {
  const t = norm(pergunta);
  if (RPG_STRONG_HINT.test(t)) return true;
  if (RPG_FINANCE_HINT.test(t) && RPG_MANAGE_HINT.test(t)) return true;
  if (RPG_FINANCE_HINT.test(t) && RPG_EARN_HINT.test(t)) return true;
  return false;
}

function memoryKey(ctx, player) {
  return `${ctx.jid}:${player.id}`;
}

function getDialogMemory(ctx, player) {
  return dialogMemory.get(memoryKey(ctx, player)) || [];
}

function rememberDialog(ctx, player, role, text) {
  const key = memoryKey(ctx, player);
  const list = dialogMemory.get(key) || [];
  list.push({ role, text: String(text || "").replace(/\s+/g, " ").trim().slice(0, MEMORY_TEXT_MAX) });
  while (list.length > MEMORY_MAX) list.shift();
  dialogMemory.set(key, list);
}

function contractSnapshot(player) {
  return Object.keys(SERVICE_DEFS).reduce((o, key) => {
    o[key] = contractIsActive(player, key) ? `ativo:${remainingContract(player, key)}` : "inativo";
    return o;
  }, {});
}

function compactState(player, question = "") {
  const p = ensurePassiveState(player);
  const m = ensureManagementState(player);
  const farm = p.farm;
  const company = p.company;
  const q = norm(question);
  const state = {
    nivel: n(player.progression?.level || 1),
    carteira: n(player.economy?.wallet),
    banco: n(player.economy?.bank),
    contratos: contractSnapshot(player),
  };

  if (/fazend|patrimon|semente|armaz|colheit|plant|melhor/.test(q)) {
    const stock = farm.active ? compactFarmStock(player) : null;
    const next = farm.active ? farmNextHarvest(player) : null;
    state.fazenda = farm.active ? {
      nivel: farm.level,
      foco: farm.focus,
      canteiros_ocupados: farm.plots?.length || 0,
      armazem: stock ? `${stock.usage.total}/${stock.capacity}` : null,
      sementes: stock?.seeds?.map((x) => `${x.crop.name}:${x.qty}`) || [],
      producao: stock?.produce?.map((x) => `${x.crop.name}:${x.qty}`) || [],
      proxima_colheita_min: next ? (next.ready ? 0 : Math.ceil(next.ms / 60000)) : null,
      proximo_upgrade: farmUpgradeCost(farm),
      venda_automatica_pct: m.serviceSettings.properties.autoSellPct,
      orcamento_agente: m.serviceSettings.properties.autoSpendLimit,
    } : { possui: false };
  }

  if (/empresa|negocio|patrimon|melhor/.test(q)) {
    state.empresa = company.active ? {
      tipo: company.type,
      nivel: company.level,
      caixa_pendente: n(company.pending),
      proximo_upgrade: companyUpgradeCost(company),
    } : { possui: false };
  }

  if (/invest|aplicac|rendimento|juros/.test(q)) {
    state.investimentos = ensureInvestmentState(player).filter((x) => !x.claimed).map((x) => ({
      plano: x.planName,
      valor: n(x.amount),
      retorno_previsto: maturedAmount(x),
      vence_em_min: Math.max(0, Math.ceil((n(x.maturesAt) - Date.now()) / 60000)),
    }));
    state.config_investimentos = m.serviceSettings.investments;
  }

  if (/dinheiro|finance|carteira|banco|saldo/.test(q)) {
    state.config_financeiro = m.serviceSettings.finance;
  }

  if (/picaret|miner|vara\b|pesc|machad|lenh|ferrament|loja/.test(q)) {
    const equipped = (slot) => {
      const id = player.tools?.equipped?.[slot];
      const list = Array.isArray(player.tools?.[slot]) ? player.tools[slot] : [];
      const tool = id ? list.find((x) => x.id === id) : list.find((x) => x.equipped) || list[0];
      return tool ? { tier: tool.tier, upgrade: tool.upgradeLevel || tool.level || 0, condicao: tool.condition ?? tool.durability ?? null } : null;
    };
    state.ferramentas = {
      picareta: equipped("pickaxe"),
      vara: equipped("fishingRod"),
      machado: equipped("axe"),
    };
    state.mochila = player.inventory?.backpack || "inicial";
  }

  if (/fome|energia|cansac|descans|hotel|comida|alimento/.test(q)) {
    state.condicao = {
      energia_pct: n(player.rayCity?.energyPct ?? 100),
      fome_pct: n(player.rayCity?.hungerPct ?? 100),
    };
  }

  return state;
}

function toolsDisponiveis(player) {
  const props = contractIsActive(player, "properties");
  const finance = contractIsActive(player, "finance");
  const investments = contractIsActive(player, "investments");
  const p = ensurePassiveState(player);
  const list = [
    `hire_service(area: properties|finance|investments, hours: 1|3|6) — pode contratar mesmo sem contrato ativo`,
  ];
  if (props) {
    if (p.farm.active) list.push("farm_upgrade()", "farm_restock(crop, qty)", "farm_sell(crop, qty|'tudo')", "set_property_budget(value)");
    if (p.company.active) list.push("company_collect()", "company_upgrade()");
  }
  if (finance) list.push("finance_deposit(amount)", "finance_withdraw(amount)", "set_finance_target(value)");
  if (investments) list.push("invest(plan, amount)", "claim_matured_investments()", "set_investment_profile(profile)", "set_investment_max(value)", "set_investment_reserve(value)");
  return list;
}

function reportContext(player, question) {
  const q = norm(question);
  if (/relator|como ta|como esta|quanto rendeu|quanto lucrou|resumo|situacao/.test(q)) {
    if (/fazend/.test(q)) return buildReport(player, "fazenda");
    if (/empresa|patrimon|propriedad/.test(q)) return buildServiceReport(player, "properties");
    if (/invest/.test(q)) return buildServiceReport(player, "investments");
    if (/dinheiro|finance|carteira|banco|saldo/.test(q)) return buildServiceReport(player, "finance");
  }
  return "";
}

function clip(text, max) {
  const s = String(text || "").replace(/\s+/g, " ").trim();
  if (s.length <= max) return s;
  return `${s.slice(0, Math.max(0, max - 1))}…`;
}

function fitPrompt(parts, max = MAX_PROMPT_CHARS) {
  let out = parts.filter(Boolean).join("\n\n");
  if (out.length <= max) return out;

  // Última blindagem. O prompt já é montado por relevância, mas jamais
  // deixamos uma conversa/histórico inesperado virar URL/corpo gigante.
  out = out.slice(0, max);
  const cut = out.lastIndexOf("\n");
  return (cut > max * 0.75 ? out.slice(0, cut) : out).trim();
}

function makePrompt(ctx, player, question) {
  const prefix = ctx.prefixo || "#";
  const knowledge = buildRpgKnowledge(question, prefix, { maxRelevant: 2 });
  const state = compactState(player, question);
  const tools = toolsDisponiveis(player);
  const report = clip(reportContext(player, question), 650);
  const memory = getDialogMemory(ctx, player).slice(-2);
  const memoryText = memory.length
    ? memory.map((m) => `${m.role === "assistant" ? "R" : "J"}:${clip(m.text, MEMORY_TEXT_MAX)}`).join("\n")
    : "";

  const rules = [
    "Você é Rayssa, agente da RAY CITY no WhatsApp.",
    "Responda em pt-BR, curta, natural, organizada e útil; use emojis só quando ajudam.",
    "Dúvidas: ensine usando apenas CONHECIMENTO/ESTADO. Ações administrativas exigem contrato da área.",
    "Ordem direta do jogador autoriza somente aquela ação. Orçamento automático é só para trabalho offline.",
    "Nunca invente saldo, item, preço ou ação concluída. No máximo 1 ferramenta por mensagem.",
    "Se faltar dado indispensável, pergunte apenas esse dado.",
    "Saída SOMENTE JSON: {\"reply\":\"texto\",\"action\":null} ou {\"reply\":\"texto\",\"action\":{\"tool\":\"nome\",\"args\":{}}}."
  ].join(" ");

  const prompt = fitPrompt([
    rules,
    `[Q] ${clip(question, 500)}`,
    `[STATE] ${JSON.stringify(state)}`,
    `[KNOW] ${clip(knowledge, 1_100)}`,
    `[TOOLS] ${clip(tools.join("; "), 650)}`,
    memoryText ? `[MEM] ${memoryText}` : "",
    report ? `[REPORT] ${report}` : "",
  ]);

  console.log(
    `[RAYSSA_RPG_AGENT] prompt_chars=${prompt.length} est_tokens~${Math.ceil(prompt.length / 4)} ` +
    `memory=${memory.length} tools=${tools.length}`
  );
  return prompt;
}

function parseAgentJson(text) {
  const raw = String(text || "").trim();
  const cleaned = raw.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  try {
    const x = JSON.parse(cleaned);
    return {
      reply: typeof x?.reply === "string" ? x.reply.trim() : "",
      action: x?.action && typeof x.action === "object" ? x.action : null,
    };
  } catch {}
  const m = cleaned.match(/\{[\s\S]*\}/);
  if (m) {
    try {
      const x = JSON.parse(m[0]);
      return { reply: String(x?.reply || "").trim(), action: x?.action && typeof x.action === "object" ? x.action : null };
    } catch {}
  }
  return { reply: cleaned, action: null };
}

function requireContract(player, key) {
  if (!contractIsActive(player, key)) {
    const label = key === "properties" ? "Patrimônio" : key === "finance" ? "Financeiro" : "Investimentos";
    return { ok: false, text: `🔒 Essa ação faz parte do contrato *${label}*. Abra *#rayssa* para contratar.` };
  }
  return { ok: true };
}

function numArg(v) {
  const x = Math.floor(Number(v));
  return Number.isFinite(x) && x > 0 ? x : 0;
}

async function executeTool(ctx, player, action) {
  const tool = String(action?.tool || "").trim();
  const args = action?.args && typeof action.args === "object" ? action.args : {};
  if (!tool) return { ok: false, text: "⚠️ Não entendi qual ação executar." };
  if (player.metadata?.frozen) return { ok: false, text: "🧊 Sua conta de RPG está congelada agora." };

  if (tool === "hire_service") {
    const area = String(args.area || "");
    const hours = numArg(args.hours);
    const r = await hireService(player, area, hours, { groupId: ctx.jid });
    if (!r.ok) {
      if (r.reason === "active") return { ok: false, text: `🟢 ${r.def?.name || "Contrato"} já está ativo • ${r.remaining}.` };
      if (r.reason === "property") return { ok: false, text: "🏡 Você precisa ter fazenda ou empresa para contratar Patrimônio." };
      if (r.reason === "level") return { ok: false, text: `🔒 Investimentos gerenciados liberam no nível ${r.level}.` };
      if (r.reason === "gold") return { ok: false, text: `💰 Esse contrato custa ${formatRayGold(r.cost)}.` };
      return { ok: false, text: "⏱️ Escolha um contrato de 1h, 3h ou 6h." };
    }
    return { ok: true, text: `✅ ${r.def.emoji} *${r.def.name} contratado* • ${r.hours}h • ${formatRayGold(r.price)}.` };
  }

  if (["farm_upgrade","farm_restock","farm_sell","set_property_budget","company_collect","company_upgrade"].includes(tool)) {
    const gate = requireContract(player, "properties"); if (!gate.ok) return gate;
    if (tool === "farm_upgrade") {
      const r = await upgradeFarm(player, { groupId: ctx.jid });
      if (!r.ok) {
        if (r.reason === "notOwned") return { ok: false, text: "🌾 Você ainda não possui uma fazenda." };
        if (r.reason === "max") return { ok: false, text: "🏆 Sua fazenda já está no nível máximo." };
        if (r.reason === "gold") return { ok: false, text: `💰 O upgrade custa ${formatRayGold(r.cost)} e não há Gold suficiente na carteira.` };
      }
      await recordServiceAction(player, "properties", "farm_upgrade", { level: r.level, cost: r.cost, source: "ai" }, { spent: r.cost });
      return { ok: true, text: `⬆️ *Fazenda melhorada para Nv.${r.level}* • custo ${formatRayGold(r.cost)} • armazém ${r.warehouse} • ${r.plots} canteiros.` };
    }
    if (tool === "farm_restock") {
      const qty = Math.min(200, numArg(args.qty));
      const r = await stockFarmSeeds(player, args.crop || "milho", qty, { groupId: ctx.jid });
      if (!r.ok) {
        if (r.reason === "space") return { ok: false, text: `📦 Não cabe tudo. Espaço livre: ${r.free}.` };
        if (r.reason === "gold") return { ok: false, text: `💰 A reposição custa ${formatRayGold(r.cost)}.` };
        return { ok: false, text: "🌱 Não consegui repor essas sementes." };
      }
      await recordServiceAction(player, "properties", "restock", { crop: r.crop.key, qty: r.qty, cost: r.cost, source: "ai" }, { spent: r.cost });
      return { ok: true, text: `🌱 Reposição feita • ${r.crop.emoji} ${r.qty} sementes de ${r.crop.name} • ${formatRayGold(r.cost)}.` };
    }
    if (tool === "farm_sell") {
      const r = await sellFarmProduce(player, args.crop || "milho", args.qty ?? "tudo", { groupId: ctx.jid });
      if (!r.ok) return { ok: false, text: r.reason === "empty" ? `📦 Não há ${r.crop?.name || "essa produção"} para vender.` : "💰 Não consegui concluir essa venda." };
      await recordServiceAction(player, "properties", "farm_sale", { crop: r.crop.key, qty: r.qty, revenue: r.revenue, source: "ai" }, { earned: r.revenue });
      return { ok: true, text: `💰 Venda concluída • ${r.crop.emoji} ${r.qty} ${r.crop.name} • +${formatRayGold(r.revenue)}.` };
    }
    if (tool === "set_property_budget") {
      const value = numArg(args.value);
      const set = await setPropertyAutoSpend(player, value);
      return { ok: true, text: `🏡 Orçamento automático deste contrato: *${formatRayGold(set)}*.` };
    }
    if (tool === "company_collect") {
      const r = await collectCompany(player, { groupId: ctx.jid });
      if (!r.ok) return { ok: false, text: r.reason === "notOwned" ? "🏢 Você ainda não possui empresa." : "💼 O caixa da empresa está vazio." };
      await recordServiceAction(player, "properties", "company_collect", { amount: r.amount, source: "ai" }, { earned: r.amount });
      return { ok: true, text: `🏢 Caixa coletado • +${formatRayGold(r.amount)} na carteira.` };
    }
    if (tool === "company_upgrade") {
      const r = await upgradeCompany(player, { groupId: ctx.jid });
      if (!r.ok) {
        if (r.reason === "notOwned") return { ok: false, text: "🏢 Você ainda não possui empresa." };
        if (r.reason === "max") return { ok: false, text: "🏆 Sua empresa já está no nível máximo." };
        if (r.reason === "gold") return { ok: false, text: `💰 O upgrade custa ${formatRayGold(r.cost)}.` };
      }
      await recordServiceAction(player, "properties", "company_upgrade", { level: r.level, cost: r.cost, source: "ai" }, { spent: r.cost });
      return { ok: true, text: `🏢 *Empresa melhorada para Nv.${r.level}* • ${formatRayGold(r.cost)}.` };
    }
  }

  if (["finance_deposit","finance_withdraw","set_finance_target"].includes(tool)) {
    const gate = requireContract(player, "finance"); if (!gate.ok) return gate;
    if (tool === "finance_deposit") {
      const r = await deposit(null, player, numArg(args.amount), { groupId: ctx.jid });
      if (!r.ok) return { ok: false, text: "💳 Não há saldo suficiente na carteira para esse depósito." };
      await recordServiceAction(player, "finance", "deposit", { amount: numArg(args.amount), credited: r.credited, fee: r.fee, source: "ai" }, { spent: r.fee });
      return { ok: true, text: `🏦 Organizado • ${formatRayGold(r.credited)} enviados ao banco • taxa ${formatRayGold(r.fee)}.` };
    }
    if (tool === "finance_withdraw") {
      const r = await withdraw(null, player, numArg(args.amount), { groupId: ctx.jid });
      if (!r.ok) return { ok: false, text: "💳 Não há saldo suficiente no banco para esse saque." };
      await recordServiceAction(player, "finance", "withdraw", { amount: numArg(args.amount), received: r.received, fee: r.fee, source: "ai" }, { spent: r.fee });
      return { ok: true, text: `💵 Saque realizado • ${formatRayGold(r.received)} na carteira • taxa ${formatRayGold(r.fee)}.` };
    }
    const set = await setFinanceTarget(player, numArg(args.value));
    return { ok: true, text: `💳 Meta de carteira definida em *${formatRayGold(set)}*.` };
  }

  if (["invest","claim_matured_investments","set_investment_profile","set_investment_max","set_investment_reserve"].includes(tool)) {
    const gate = requireContract(player, "investments"); if (!gate.ok) return gate;
    if (tool === "set_investment_profile") {
      const r = await setInvestmentProfile(player, args.profile);
      return r.ok ? { ok: true, text: `📈 Perfil alterado para *${r.profile}*.` } : { ok: false, text: "📈 Perfis válidos: conservador, equilibrado ou agressivo." };
    }
    if (tool === "set_investment_max") {
      const set = await setInvestmentMax(player, numArg(args.value));
      return { ok: true, text: `📈 Limite por aplicação: *${formatRayGold(set)}*.` };
    }
    if (tool === "set_investment_reserve") {
      const set = await setInvestmentReserve(player, numArg(args.value));
      return { ok: true, text: `🛡️ Reserva protegida no banco: *${formatRayGold(set)}*.` };
    }
    if (tool === "claim_matured_investments") {
      const list = ensureInvestmentState(player).filter((x) => !x.claimed && Date.now() >= n(x.maturesAt));
      if (!list.length) return { ok: false, text: "⏳ Não há investimentos vencidos para resgatar agora." };
      let total = 0, profit = 0, count = 0;
      for (const inv of list) {
        const r = await claimInvestment(player, inv.id, { save: false });
        if (r.ok) { total += r.total; profit += r.profit; count++; }
      }
      await saveData({ critical: true });
      await recordServiceAction(player, "investments", "claim", { plan: `${count} aplicação(ões)`, total, profit, source: "ai" }, { earned: profit });
      return { ok: true, text: `📈 ${count} aplicação(ões) resgatada(s) • ${formatRayGold(total)} retornaram ao banco • lucro +${formatRayGold(profit)}.` };
    }
    if (tool === "invest") {
      const plan = getInvestmentPlan(args.plan) || INVESTMENT_PLANS.find((x) => x.key === String(args.plan || ""));
      if (!plan) return { ok: false, text: "📈 Não encontrei esse plano de investimento." };
      const settings = ensureManagementState(player).serviceSettings.investments;
      const amount = numArg(args.amount);
      if (amount > settings.maxPerOperation) return { ok: false, text: `🛡️ Seu limite por aplicação é ${formatRayGold(settings.maxPerOperation)}.` };
      if (n(player.economy?.bank) - amount < settings.bankReserve) return { ok: false, text: `🛡️ Essa aplicação invadiria sua reserva protegida de ${formatRayGold(settings.bankReserve)}.` };
      const r = await invest(player, plan, amount, { save: true });
      if (!r.ok) {
        if (r.reason === "level") return { ok: false, text: `🔒 ${plan.name} exige nível ${r.level}.` };
        if (r.reason === "active") return { ok: false, text: `📈 Você já tem uma aplicação ativa em ${plan.name}.` };
        if (r.reason === "range") return { ok: false, text: `📊 ${plan.name} aceita ${formatRayGold(r.min)} a ${formatRayGold(r.max)}.` };
        if (r.reason === "bank") return { ok: false, text: "🏦 O banco não tem saldo suficiente." };
      }
      await recordServiceAction(player, "investments", "invest", { plan: plan.name, amount, maturesAt: r.investment.maturesAt, source: "ai" }, { spent: amount });
      return { ok: true, text: `📈 Aplicação feita • *${plan.name}* • ${formatRayGold(amount)} • vence em ${plan.hours}h • retorno ${plan.yieldPct}%.` };
    }
  }

  return { ok: false, text: "⚠️ Essa ação não está disponível para a Rayssa agora." };
}

function respostaContingencia(ctx, player, question) {
  const q = norm(question);
  const p = ctx.prefixo || "#";
  const state = compactState(player, question);

  if (/ganh\w*.*(gold|dinheiro|grana)|como.*(gold|dinheiro)|ficar rico|renda/.test(q)) {
    const linhas = [
      "💰 *RAY CITY • COMO CRESCER AGORA*",
      "",
      `⚡ Dinheiro rápido: *${p}trabalhar* e as profissões do seu equipamento.`,
      `🎁 Não esqueça do *${p}diario*.`,
    ];
    if (state.fazenda?.possui !== false) linhas.push("🌾 Sua fazenda pode virar renda recorrente enquanto você fica offline.");
    else linhas.push(`🌾 Quando puder, a fazenda abre uma rota de renda offline: *${p}fazenda*.`);
    if (n(state.banco) > 0) linhas.push(`📈 Você tem ${formatRayGold(state.banco)} no banco; veja *${p}investimentos* antes de deixar tudo parado.`);

    return linhas.join("\n");
  }

  if (/picaret/.test(q)) {
    return [
      "⛏️ *PICARETAS*",
      "",
      `Abra *${p}loja mineracao* para ver as opções.`,
      `Você pode comprar pelo número mostrado ou pelo nome da ferramenta.`,

    ].join("\n");
  }

  if (/fazend/.test(q)) {
    return [
      "🌾 *FAZENDA*",
      "",
      `Veja seu painel em *${p}fazenda*.`,
      `Sementes e armazém ficam no próprio sistema da fazenda; melhorias também aparecem ali.`,
      `Se tiver contrato de Patrimônio, ordens como “Ray melhore minha fazenda” podem ser executadas pela agente.`,

    ].join("\n");
  }

  return "🩷 Não consegui aprofundar essa resposta agora, mas seus contratos continuam funcionando normalmente.";
}

function cacheableHelpQuestion(question) {
  const t = norm(question);
  return !/\b(relator|resumo|situacao|saldo|quanto|meu|minha|meus|minhas|tenho|tem|agora|hoje|rendeu|lucrou|produziu|vendeu|contrat|melhor|compra|vende|invista|aplique|resgat|depos|sac)\w*\b/.test(t);
}

function cacheKey(ctx, question, player) {
  return `${ctx.jid}:${player.id}:${norm(question)}:${n(player.economy?.wallet)}:${n(player.economy?.bank)}:${JSON.stringify(contractSnapshot(player))}`;
}

async function tratarRayssaRpgAgent(ctx, pergunta) {
  if (!ctx?.eGrupo || !pareceRpg(pergunta)) return false;
  const player = await ensureRpgPlayer(ctx);
  if (!player) return true;

  const lockKey = `${ctx.jid}:${player.id}`;
  if (activeByPlayer.has(lockKey)) {
    await ctx.reply("⏳ Já tô analisando sua última mensagem. Me dá só um instante.");
    return true;
  }

  const key = cacheKey(ctx, pergunta, player);
  const cached = cacheableHelpQuestion(pergunta) ? answerCache.get(key) : null;
  if (cached && Date.now() - cached.at < CACHE_MS && !cached.action) {
    await ctx.reply(cached.reply);
    return true;
  }

  activeByPlayer.add(lockKey);
  try {
    await ctx.react("🧠").catch(() => {});
    if (!(await waitForProviderSlot())) {
      const fallback = respostaContingencia(ctx, player, pergunta);
      await ctx.reply(fallback);
      rememberDialog(ctx, player, "assistant", fallback);
      return true;
    }
    rememberDialog(ctx, player, "user", pergunta);
    const prompt = makePrompt(ctx, player, pergunta);
    const { raw, provider } = await chamarAgenteComFallback(prompt);
    const plan = parseAgentJson(raw);
    if (!plan.reply && !plan.action) throw new Error(`Resposta inválida do provedor ${provider}`);
    const reply = formatarRespostaIA(plan.reply || "Entendi. Vou olhar isso pela RAY CITY.");

    if (!plan.action) {
      if (cacheableHelpQuestion(pergunta)) answerCache.set(key, { at: Date.now(), reply, action: false });
      await ctx.reply(reply);
      rememberDialog(ctx, player, "assistant", reply);
      await ctx.react("✅").catch(() => {});
      return true;
    }

    if (!actionExplicitlyRequested(pergunta, String(plan.action?.tool || ""))) {
      // A IA pode explicar uma ação sem executá-la. Perguntas como
      // “como melhoro minha fazenda?” nunca viram gasto por engano.
      await ctx.reply(reply);
      await ctx.react("✅").catch(() => {});
      return true;
    }

    const result = await executeTool(ctx, player, plan.action);
    const parts = [];
    if (reply) parts.push(reply);
    if (result?.text) parts.push(result.text);
    const finalText = parts.join("\n\n");
    await ctx.reply(finalText);
    rememberDialog(ctx, player, "assistant", finalText);
    await ctx.react(result?.ok ? "✅" : "⚠️").catch(() => {});
    return true;
  } catch (e) {
    console.error("[RAYSSA_RPG_AGENT]", e?.message || e);

    // Ordens reais ainda descem para o parser local, que consegue executar
    // ações seguras mesmo numa queda total dos provedores. Perguntas de ajuda
    // recebem uma resposta útil baseada no estado real em vez daquele aviso
    // seco de “tenta novamente”.
    const pareceOrdem = /\b(melhor|upa|upgrade|compra|compre|vende|venda|invista|aplique|resgata|resgate|deposita|deposite|saca|saque|contrata|contrate|cuida|gerencia|administra|pode gastar)\w*\b/.test(norm(pergunta));
    if (pareceOrdem) return false;

    const fallback = respostaContingencia(ctx, player, pergunta);
    await ctx.reply(fallback);
    rememberDialog(ctx, player, "assistant", fallback);
    await ctx.react("🛰️").catch(() => {});
    return true;
  } finally {
    activeByPlayer.delete(lockKey);
  }
}

export { pareceRpg, tratarRayssaRpgAgent };
