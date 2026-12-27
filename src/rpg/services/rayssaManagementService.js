import {
  ensurePassiveState,
  activateFarmManagerSession,
  managerIsActive,
  remainingManager,
  setManagerAutoSell,
  stockFarmSeeds,
  upgradeFarm,
  upgradeCompany,
  farmUpgradeCost,
  companyUpgradeCost,
  companyDef,
  compactFarmStock,
  farmNextHarvest,
  cropForFarm,
  cropMarketPrice,
  FARM_CROPS,
} from "./passiveEconomyService.js";
import {
  ensureInvestmentState,
  maturedAmount,
  invest,
  claimInvestment,
  INVESTMENT_PLANS,
} from "./investmentService.js";
import { addBankGold, removeGold, deposit } from "./financeService.js";
import { saveData } from "./persistenceService.js";
import { formatRayGold } from "../config/raycity.config.js";

const HOUR = 60 * 60 * 1000;
const MIN = 60 * 1000;
const DAY = 24 * HOUR;

const SERVICE_DEFS = {
  properties: {
    key: "properties", emoji: "🏡", name: "Patrimônio",
    description: "fazenda, empresa e propriedades",
    plans: { 1: 700, 3: 1_800, 6: 3_000 },
  },
  finance: {
    key: "finance", emoji: "💳", name: "Financeiro",
    description: "carteira, banco e organização do caixa",
    plans: { 1: 450, 3: 1_100, 6: 1_800 },
  },
  investments: {
    key: "investments", emoji: "📈", name: "Investimentos",
    description: "aplicações, vencimentos e reinvestimento",
    plans: { 1: 600, 3: 1_500, 6: 2_500 },
  },
};

const norm = (v) => String(v || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
const num = (v, d = 0) => Number.isFinite(Number(v)) ? Number(v) : d;
const clamp = (v, a, b) => Math.max(a, Math.min(b, Number(v) || 0));

function serviceKey(query) {
  const t = norm(query);

  // Aceita tanto o texto digitado pelo jogador quanto as chaves internas.
  // Isso evita normalizar duas vezes (ex.: "financeiro" -> "finance" -> null).
  if (/^(1|properties|property|patrimonio|propriedade|propriedades|fazenda|empresa|imoveis?)$/.test(t)) return "properties";
  if (/^(2|finance|financeiro|financas?|dinheiro|caixa|banco|saldo)$/.test(t)) return "finance";
  if (/^(3|investments|investment|investimentos?|investir|aplicacoes?|aplicacao)$/.test(t)) return "investments";
  return null;
}

function defaultContract(key) {
  return {
    key,
    active: false,
    hiredAt: 0,
    expiresAt: 0,
    hours: 0,
    paid: 0,
    lastRunAt: 0,
    actions: 0,
    spent: 0,
    earned: 0,
    history: [],
  };
}

function ensureManagementState(player) {
  const m = ensurePassiveState(player).manager;
  m.contracts ||= {};
  for (const key of Object.keys(SERVICE_DEFS)) {
    m.contracts[key] ||= defaultContract(key);
    const c = m.contracts[key];
    c.history = Array.isArray(c.history) ? c.history : [];
    c.active = !!c.active;
    c.lastRunAt = num(c.lastRunAt);
    c.actions = num(c.actions);
    c.spent = num(c.spent);
    c.earned = num(c.earned);
  }

  m.serviceSettings ||= {
    properties: {
      autoSellPct: num(m.settings?.autoSellPct, 70),
      autoSpendLimit: 0,
      walletReserve: 15_000,
      autoRestockQty: 20,
      autoCompanyCollect: true,
    },
    finance: {
      walletTarget: 25_000,
      bankReserve: 30_000,
      autoDeposit: true,
      allowAutoWithdraw: false,
    },
    investments: {
      profile: "equilibrado",
      bankReserve: 40_000,
      maxPerOperation: 25_000,
    },
  };
  m.serviceSettings.properties ||= {};
  m.serviceSettings.finance ||= {};
  m.serviceSettings.investments ||= {};

  const ps = m.serviceSettings.properties;
  ps.autoSellPct = clamp(ps.autoSellPct ?? m.settings?.autoSellPct ?? 70, 0, 80);
  ps.autoSpendLimit = Math.max(0, Math.floor(num(ps.autoSpendLimit)));
  ps.walletReserve = Math.max(0, Math.floor(num(ps.walletReserve, 15_000)));
  ps.autoRestockQty = Math.max(5, Math.min(100, Math.floor(num(ps.autoRestockQty, 20))));
  ps.autoCompanyCollect = ps.autoCompanyCollect !== false;

  const fs = m.serviceSettings.finance;
  fs.walletTarget = Math.max(5_000, Math.floor(num(fs.walletTarget, 25_000)));
  fs.bankReserve = Math.max(0, Math.floor(num(fs.bankReserve, 30_000)));
  fs.autoDeposit = fs.autoDeposit !== false;
  fs.allowAutoWithdraw = !!fs.allowAutoWithdraw;

  const is = m.serviceSettings.investments;
  if (!['conservador','equilibrado','agressivo'].includes(is.profile)) is.profile = 'equilibrado';
  is.bankReserve = Math.max(0, Math.floor(num(is.bankReserve, 40_000)));
  is.maxPerOperation = Math.max(2_000, Math.floor(num(is.maxPerOperation, 25_000)));

  m.serviceInbox = Array.isArray(m.serviceInbox) ? m.serviceInbox : [];

  // Migra contrato horário V11 para Patrimônio sem perder o tempo restante.
  if (!m.managementMigratedV12) {
    if (m.active && num(m.expiresAt) > Date.now()) {
      const c = m.contracts.properties;
      c.active = true;
      c.hiredAt = num(m.hiredAt, Date.now());
      c.expiresAt = num(m.expiresAt);
      c.hours = num(m.planHours, 0);
      c.paid = num(m.currentSession?.salary, 0);
    }
    m.managementMigratedV12 = true;
  }

  return m;
}

function addHistory(player, key, type, data = {}, at = Date.now()) {
  const m = ensureManagementState(player);
  const c = m.contracts[key];
  if (!c) return;
  c.history.unshift({ at, type, ...data });
  if (c.history.length > 30) c.history.length = 30;
  c.actions += 1;
}

async function recordServiceAction(player, key, type, data = {}, { spent = 0, earned = 0, at = Date.now(), save = true } = {}) {
  const m = ensureManagementState(player);
  const c = m.contracts[key];
  if (!c) return false;
  c.spent += Math.max(0, Math.floor(num(spent)));
  c.earned += Math.max(0, Math.floor(num(earned)));
  addHistory(player, key, type, data, at);
  if (save) await saveData({ critical: true });
  return true;
}

function pushInbox(player, text) {
  const m = ensureManagementState(player);
  if (!text) return;
  m.serviceInbox.push({ at: Date.now(), text: String(text) });
  if (m.serviceInbox.length > 8) m.serviceInbox.splice(0, m.serviceInbox.length - 8);
}

async function consumeServiceInbox(player) {
  const m = ensureManagementState(player);
  if (!m.serviceInbox.length) return null;
  const items = m.serviceInbox.splice(0, Math.min(4, m.serviceInbox.length));
  await saveData({ critical: true });
  return items.map((x) => x.text).join("\n");
}

function contractIsActive(player, key, at = Date.now()) {
  const c = ensureManagementState(player).contracts[key];
  return !!(c?.active && num(c.expiresAt) > at);
}

function remainingContract(player, key, at = Date.now()) {
  const c = ensureManagementState(player).contracts[key];
  const ms = Math.max(0, num(c?.expiresAt) - at);
  if (!ms) return "inativo";
  const mins = Math.max(1, Math.ceil(ms / MIN));
  const h = Math.floor(mins / 60);
  const r = mins % 60;
  return h ? `${h}h${r ? ` ${r}min` : ""}` : `${mins}min`;
}

function expireContracts(player, now = Date.now()) {
  const m = ensureManagementState(player);
  let changed = false;
  for (const key of Object.keys(SERVICE_DEFS)) {
    const c = m.contracts[key];
    if (c.active && num(c.expiresAt) <= now) {
      c.active = false;
      c.endedAt = num(c.expiresAt, now);
      changed = true;
      addHistory(player, key, "expired", {}, c.endedAt);
    }
  }
  if (!contractIsActive(player, "properties", now) && m.active) {
    m.active = false;
    changed = true;
  }
  return changed;
}

async function hireService(player, areaQuery, hours, { groupId } = {}) {
  const rawArea = norm(areaQuery);
  const key = SERVICE_DEFS[rawArea] ? rawArea : serviceKey(areaQuery);
  const def = SERVICE_DEFS[key];
  const h = Number(hours);
  if (!def || !def.plans[h]) return { ok: false, reason: "plan", key, def };

  const m = ensureManagementState(player);
  const c = m.contracts[key];
  if (contractIsActive(player, key)) return { ok: false, reason: "active", key, def, remaining: remainingContract(player, key) };

  const s = ensurePassiveState(player);
  if (key === "properties" && !s.farm.active && !s.company.active) return { ok: false, reason: "property" };
  if (key === "investments" && Number(player.progression?.level || 1) < 5) return { ok: false, reason: "level", level: 5 };

  const price = def.plans[h];
  const pay = await removeGold(null, player, price, { reason: `rayssa_${key}`, category: "service", groupId, save: false });
  if (!pay.ok) return { ok: false, reason: "gold", cost: price, key, def };

  const now = Date.now();
  Object.assign(c, {
    active: true, hiredAt: now, expiresAt: now + h * HOUR, hours: h,
    paid: price, lastRunAt: now, actions: 0, spent: 0, earned: 0, history: [],
  });
  addHistory(player, key, "hired", { hours: h, price }, now);

  if (key === "properties") {
    m.pendingDecision = null;
    m.lastUpgradePromptLevel = null;
    m.settings.autoSellPct = m.serviceSettings.properties.autoSellPct;
    activateFarmManagerSession(player, h, price, { now });
  }

  await saveData({ critical: true });
  return { ok: true, key, def, hours: h, price, expiresAt: c.expiresAt };
}

async function cancelService(player, areaQuery) {
  const key = serviceKey(areaQuery);
  if (!key) return { ok: false, reason: "area" };
  const m = ensureManagementState(player), c = m.contracts[key];
  if (!contractIsActive(player, key)) return { ok: false, reason: "inactive", key };
  c.active = false;
  c.cancelledAt = Date.now();
  addHistory(player, key, "cancelled", {}, c.cancelledAt);
  if (key === "properties") m.active = false;
  await saveData({ critical: true });
  return { ok: true, key };
}

async function setPropertyAutoSpend(player, value) {
  const m = ensureManagementState(player);
  m.serviceSettings.properties.autoSpendLimit = Math.max(0, Math.floor(num(value)));
  await saveData({ critical: true });
  return m.serviceSettings.properties.autoSpendLimit;
}

async function setPropertyReserve(player, value) {
  const m = ensureManagementState(player);
  m.serviceSettings.properties.walletReserve = Math.max(0, Math.floor(num(value)));
  await saveData({ critical: true });
  return m.serviceSettings.properties.walletReserve;
}

async function setFinanceTarget(player, value) {
  const m = ensureManagementState(player);
  m.serviceSettings.finance.walletTarget = Math.max(5_000, Math.floor(num(value)));
  await saveData({ critical: true });
  return m.serviceSettings.finance.walletTarget;
}

async function setInvestmentProfile(player, profile) {
  const p = norm(profile);
  if (!['conservador','equilibrado','agressivo'].includes(p)) return { ok: false };
  ensureManagementState(player).serviceSettings.investments.profile = p;
  await saveData({ critical: true });
  return { ok: true, profile: p };
}

async function setInvestmentMax(player, value) {
  const m = ensureManagementState(player);
  m.serviceSettings.investments.maxPerOperation = Math.max(2_000, Math.floor(num(value)));
  await saveData({ critical: true });
  return m.serviceSettings.investments.maxPerOperation;
}

async function setInvestmentReserve(player, value) {
  const m = ensureManagementState(player);
  m.serviceSettings.investments.bankReserve = Math.max(0, Math.floor(num(value)));
  await saveData({ critical: true });
  return m.serviceSettings.investments.bankReserve;
}

function canAutoSpend(player, amount) {
  const m = ensureManagementState(player);
  const c = m.contracts.properties;
  const s = m.serviceSettings.properties;
  const remainingBudget = Math.max(0, s.autoSpendLimit - c.spent);
  const wallet = num(player.economy?.wallet);
  return amount > 0 && amount <= remainingBudget && wallet - amount >= s.walletReserve;
}

async function processProperties(player, { groupId, now }) {
  if (!contractIsActive(player, "properties", now)) return false;
  const m = ensureManagementState(player), c = m.contracts.properties, s = ensurePassiveState(player);
  const settings = m.serviceSettings.properties;
  let changed = false;

  // Sincroniza a permissão de venda da fazenda com o contrato de patrimônio.
  if (m.settings.autoSellPct !== settings.autoSellPct) {
    m.settings.autoSellPct = settings.autoSellPct;
    changed = true;
  }

  // Reposição autorizada: só usa o orçamento explícito do jogador.
  if (s.farm.active && m.pendingDecision?.type === "no_seeds" && settings.autoSpendLimit > 0) {
    const crop = cropForFarm(s.farm, m.pendingDecision.crop || s.farm.focus);
    if (crop) {
      const qty = Math.min(settings.autoRestockQty, Math.max(0, compactFarmStock(player).capacity - compactFarmStock(player).usage.total));
      const cost = qty * crop.seedPrice;
      if (qty > 0 && canAutoSpend(player, cost)) {
        const r = await stockFarmSeeds(player, crop.key, qty, { groupId });
        if (r.ok) {
          c.spent += r.cost;
          addHistory(player, "properties", "restock", { crop: crop.key, qty: r.qty, cost: r.cost }, now);
          pushInbox(player, `🌱 Reposição: ${r.qty} sementes de ${crop.name} • ${formatRayGold(r.cost)}`);
          changed = true;
        }
      }
    }
  }

  // Melhoria da fazenda dentro do limite total de gasto do contrato.
  if (s.farm.active && s.farm.level < 8) {
    const cost = farmUpgradeCost(s.farm);
    const session = m.currentSession;
    const readyForUpgrade = num(session?.harvestedPlots) >= 3 || compactFarmStock(player).usage.total >= Math.floor(compactFarmStock(player).capacity * 0.7);
    if (cost > 0 && readyForUpgrade) {
      if (canAutoSpend(player, cost)) {
        const r = await upgradeFarm(player, { groupId });
        if (r.ok) {
          c.spent += r.cost;
          addHistory(player, "properties", "farm_upgrade", { level: r.level, cost: r.cost }, now);
          pushInbox(player, `⬆️ Fazenda melhorada para Nv.${r.level} • ${formatRayGold(r.cost)}`);
          changed = true;
        }
      } else if (!m.pendingDecision && m.lastUpgradePromptLevel !== s.farm.level && num(player.economy?.wallet) >= cost) {
        m.pendingDecision = {
          id: `up-${now}-${s.farm.level}`, type: "farm_upgrade", createdAt: now, notifiedAt: null,
          cost, nextLevel: s.farm.level + 1,
        };
        m.lastUpgradePromptLevel = s.farm.level;
        changed = true;
      }
    }
  }

  // Empresa: coleta automática do caixa para o banco.
  if (s.company.active && settings.autoCompanyCollect && num(s.company.pending) >= 1_000) {
    const amount = Math.floor(num(s.company.pending));
    s.company.pending = 0;
    s.company.totalCollected = num(s.company.totalCollected) + amount;
    await addBankGold(null, player, amount, { reason: "rayssa_empresa_caixa", category: "passive", groupId, save: false });
    c.earned += amount;
    addHistory(player, "properties", "company_collect", { amount }, now);
    pushInbox(player, `🏢 Caixa da empresa: +${formatRayGold(amount)} no banco`);
    changed = true;
  }

  // Melhoria da empresa também respeita o mesmo orçamento autorizado.
  if (s.company.active && s.company.level < 8) {
    const cost = companyUpgradeCost(s.company);
    if (cost > 0 && canAutoSpend(player, cost)) {
      const r = await upgradeCompany(player, { groupId });
      if (r.ok) {
        c.spent += r.cost;
        addHistory(player, "properties", "company_upgrade", { level: r.level, cost: r.cost }, now);
        pushInbox(player, `🏢 Empresa melhorada para Nv.${r.level} • ${formatRayGold(r.cost)}`);
        changed = true;
      }
    }
  }

  c.lastRunAt = now;
  return changed;
}

async function processFinance(player, { groupId, now }) {
  if (!contractIsActive(player, "finance", now)) return false;
  const m = ensureManagementState(player), c = m.contracts.finance, s = m.serviceSettings.finance;
  if (now - num(c.lastRunAt) < 30 * MIN) return false;
  c.lastRunAt = now;

  const wallet = num(player.economy?.wallet);
  const excess = Math.floor(wallet - s.walletTarget);
  if (s.autoDeposit && excess >= 10_000) {
    const amount = Math.min(excess, 60_000);
    const r = await deposit(null, player, amount, { groupId });
    if (r.ok) {
      c.spent += r.fee;
      addHistory(player, "finance", "deposit", { amount, credited: r.credited, fee: r.fee }, now);
      pushInbox(player, `💳 Caixa organizado: ${formatRayGold(r.credited)} enviados ao banco • taxa ${formatRayGold(r.fee)}`);
      return true;
    }
  }
  return false;
}

function chooseInvestment(player) {
  const m = ensureManagementState(player), settings = m.serviceSettings.investments;
  const level = Number(player.progression?.level || 1);
  const activeKeys = new Set(ensureInvestmentState(player).filter((i) => !i.claimed).map((i) => i.planKey));
  const available = Math.max(0, num(player.economy?.bank) - settings.bankReserve);
  const unlocked = INVESTMENT_PLANS.filter((p) => p.level <= level && !activeKeys.has(p.key) && p.min <= available);
  if (!unlocked.length) return null;

  let plan;
  if (settings.profile === "conservador") plan = unlocked[0];
  else if (settings.profile === "agressivo") plan = unlocked[unlocked.length - 1];
  else plan = unlocked[Math.floor((unlocked.length - 1) / 2)] || unlocked[0];

  const ratio = settings.profile === "conservador" ? 0.12 : settings.profile === "agressivo" ? 0.32 : 0.22;
  const amount = Math.min(plan.max, settings.maxPerOperation, Math.floor(available * ratio));
  if (amount < plan.min) return null;
  return { plan, amount };
}

async function processInvestments(player, { now }) {
  if (!contractIsActive(player, "investments", now)) return false;
  const m = ensureManagementState(player), c = m.contracts.investments;
  if (now - num(c.lastRunAt) < 30 * MIN) return false;
  c.lastRunAt = now;
  let changed = false;

  const active = ensureInvestmentState(player).filter((i) => !i.claimed);
  for (const inv of active) {
    if (now >= num(inv.maturesAt)) {
      const r = await claimInvestment(player, inv.id, { save: false });
      if (r.ok) {
        c.earned += r.profit;
        addHistory(player, "investments", "claim", { plan: inv.planName, total: r.total, profit: r.profit }, now);
        pushInbox(player, `📈 ${inv.planName} resgatado • lucro +${formatRayGold(r.profit)}`);
        changed = true;
      }
    }
  }

  const choice = chooseInvestment(player);
  if (choice) {
    const r = await invest(player, choice.plan, choice.amount, { save: false });
    if (r.ok) {
      c.spent += choice.amount;
      addHistory(player, "investments", "invest", { plan: choice.plan.name, amount: choice.amount, maturesAt: r.investment.maturesAt }, now);
      pushInbox(player, `📊 Aplicação feita: ${choice.plan.name} • ${formatRayGold(choice.amount)}`);
      changed = true;
    }
  }

  return changed;
}

async function processRayssaManagement(player, { groupId, now = Date.now(), allowIncome = true } = {}) {
  const m = ensureManagementState(player);

  // Faz o último acerto até o instante real de vencimento antes de encerrar.
  // Se o jogador voltar horas depois, o trabalho feito durante o contrato
  // continua aparecendo no relatório.
  const effectiveTime = (key) => {
    const c = m.contracts[key];
    if (!c?.active) return null;
    const end = num(c.expiresAt);
    if (!end) return now;
    return Math.min(now, Math.max(num(c.hiredAt, now), end - 1));
  };

  if (!allowIncome) {
    const expired = expireContracts(player, now);
    if (expired) await saveData({ critical: true });
    return { changed: expired };
  }

  const pt = effectiveTime("properties");
  const ft = effectiveTime("finance");
  const it = effectiveTime("investments");

  const p = pt !== null ? await processProperties(player, { groupId, now: pt }) : false;
  const f = ft !== null ? await processFinance(player, { groupId, now: ft }) : false;
  const i = it !== null ? await processInvestments(player, { groupId, now: it }) : false;

  const expired = expireContracts(player, now);
  const changed = expired || p || f || i;
  if (changed) await saveData({ critical: true });
  return { changed, properties: p, finance: f, investments: i };
}

function contractLine(player, key) {
  const def = SERVICE_DEFS[key];
  const active = contractIsActive(player, key);
  return `${def.emoji} ${def.name}: ${active ? `🟢 ${remainingContract(player, key)}` : "⚪ livre"}`;
}

function buildCenter(player, prefix = "#") {
  const m = ensureManagementState(player);
  const activeCount = Object.keys(SERVICE_DEFS).filter((k) => contractIsActive(player, k)).length;
  return [
    "╭━━━ 👩‍💼 𝗥𝗔𝗬𝗦𝗦𝗔 • 𝗚𝗘𝗦𝗧𝗔̃𝗢",
    "┃",
    `┣› Contratos ativos: ${activeCount}/3`,
    `┣› ${contractLine(player, "properties")}`,
    `┣› ${contractLine(player, "finance")}`,
    `┣› ${contractLine(player, "investments")}`,
    "┃",
    "┣━━━ 📋 𝗖𝗢𝗡𝗧𝗥𝗔𝗧𝗔𝗥",
    `┣› 🏡 Patrimônio • 1h ${formatRayGold(SERVICE_DEFS.properties.plans[1])} • 3h ${formatRayGold(SERVICE_DEFS.properties.plans[3])} • 6h ${formatRayGold(SERVICE_DEFS.properties.plans[6])}`,
    `┃   🌾 produção • 🏢 caixa • ⬆️ melhorias autorizadas`,
    `┃   ↳ ${prefix}rayssa contratar patrimonio 3h`,
    `┣› 💳 Financeiro • 1h ${formatRayGold(SERVICE_DEFS.finance.plans[1])} • 3h ${formatRayGold(SERVICE_DEFS.finance.plans[3])} • 6h ${formatRayGold(SERVICE_DEFS.finance.plans[6])}`,
    `┃   💰 carteira • 🏦 banco • 📊 organização do caixa`,
    `┃   ↳ ${prefix}rayssa contratar financeiro 3h`,
    `┣› 📈 Investimentos • 1h ${formatRayGold(SERVICE_DEFS.investments.plans[1])} • 3h ${formatRayGold(SERVICE_DEFS.investments.plans[3])} • 6h ${formatRayGold(SERVICE_DEFS.investments.plans[6])}`,
    `┃   📊 aplicações • ⏳ vencimentos • ♻️ reinvestimento`,
    `┃   ↳ ${prefix}rayssa contratar investimentos 3h`,
    "┃",
    "┣━━━ ⚙️ 𝗔𝗨𝗧𝗢𝗡𝗢𝗠𝗜𝗔",
    `┣› Venda da fazenda: ${m.serviceSettings.properties.autoSellPct}%`,
    `┣› Orçamento automático: ${formatRayGold(m.serviceSettings.properties.autoSpendLimit)}`,
    `┣› Perfil de investimentos: ${m.serviceSettings.investments.profile}`, 
    "┃",
    `┣› Relatórios: ${prefix}rayssa relatorio patrimonio|financeiro|investimentos`,
    "┃",
    "┣━━━ 🧠 𝗙𝗔𝗟𝗘 𝗖𝗢𝗠 𝗔 𝗥𝗔𝗬𝗦𝗦𝗔",
    "┣› 💬 “Ray, como compro uma picareta?”",
    "┣› 💬 “Ray, como deixo você cuidando do meu dinheiro?”",
    "┣› 💬 “Ray, melhore minha fazenda”",
    "╰━━━",
  ].join("\n");
}

function money24h(player) {
  const since = Date.now() - DAY;
  const hist = Array.isArray(player.economy?.history) ? player.economy.history : [];
  let gains = 0, costs = 0;
  for (const e of hist) {
    if (num(e.at) < since) continue;
    if (["credit", "bank_credit"].includes(e.type)) gains += num(e.amount);
    if (["debit", "bank_debit"].includes(e.type)) costs += num(e.amount);
  }
  return { gains, costs, net: gains - costs };
}

function recentLines(player, key, limit = 4) {
  const c = ensureManagementState(player).contracts[key];
  return c.history.slice(0, limit).map((h) => {
    if (h.type === "deposit") return `• 💳 Organizou ${formatRayGold(h.credited)} no banco`;
    if (h.type === "withdraw") return `• 💵 Sacou ${formatRayGold(h.received)} • taxa ${formatRayGold(h.fee)}`;
    if (h.type === "farm_sale") return `• 💰 Venda da fazenda • ${h.qty || 0} ${h.crop || "un."} • +${formatRayGold(h.revenue)}`;
    if (h.type === "invest") return `• 📊 Aplicou ${formatRayGold(h.amount)} em ${h.plan}`;
    if (h.type === "claim") return `• 📈 Resgatou ${h.plan} • +${formatRayGold(h.profit)}`;
    if (h.type === "restock") return `• 🌱 Reposição ${h.qty}x ${h.crop} • ${formatRayGold(h.cost)}`;
    if (h.type === "farm_upgrade") return `• ⬆️ Fazenda → Nv.${h.level} • ${formatRayGold(h.cost)}`;
    if (h.type === "company_collect") return `• 🏢 Caixa da empresa → banco • ${formatRayGold(h.amount)}`;
    if (h.type === "company_upgrade") return `• 🏢 Empresa → Nv.${h.level} • ${formatRayGold(h.cost)}`;
    if (h.type === "hired") return `• 🟢 Contrato iniciado (${h.hours}h)`;
    return null;
  }).filter(Boolean);
}

function buildFinanceReport(player) {
  const m = ensureManagementState(player), c = m.contracts.finance, d = money24h(player);
  const wallet = num(player.economy?.wallet), bank = num(player.economy?.bank);
  return [
    "╭━━━ 💳 𝗥𝗘𝗟𝗔𝗧𝗢́𝗥𝗜𝗢 𝗙𝗜𝗡𝗔𝗡𝗖𝗘𝗜𝗥𝗢",
    "┃",
    `┣› Carteira: ${formatRayGold(wallet)}`,
    `┣› Banco: ${formatRayGold(bank)}`,
    `┣› Disponível: ${formatRayGold(wallet + bank)}`,
    "┃",
    "┣━━━ 📊 𝗨́𝗟𝗧𝗜𝗠𝗔𝗦 𝟮𝟰𝗛",
    `┣› Entradas: +${formatRayGold(d.gains)}`,
    `┣› Saídas: -${formatRayGold(d.costs)}`,
    `┣› Movimento líquido: ${d.net >= 0 ? "+" : "-"}${formatRayGold(Math.abs(d.net))}`,
    "┃",
    `┣› Rayssa: ${contractIsActive(player, "finance") ? `🟢 ${remainingContract(player, "finance")}` : "⚪ sem contrato"}`,
    `┣› Meta de carteira: ${formatRayGold(m.serviceSettings.finance.walletTarget)}`,
    ...(recentLines(player, "finance").length ? ["┃", "┣━━━ 🧾 𝗔𝗖̧𝗢̃𝗘𝗦", ...recentLines(player, "finance").map((x) => `┣› ${x.slice(2)}`)] : []),
    "╰━━━",
  ].join("\n");
}

function buildInvestmentManagementReport(player) {
  const m = ensureManagementState(player);
  const list = ensureInvestmentState(player).filter((i) => !i.claimed);
  const ready = list.filter((i) => Date.now() >= num(i.maturesAt)).length;
  const applied = list.reduce((a, x) => a + num(x.amount), 0);
  const expected = list.reduce((a, x) => a + maturedAmount(x), 0);
  return [
    "╭━━━ 📈 𝗥𝗘𝗟𝗔𝗧𝗢́𝗥𝗜𝗢 𝗗𝗘 𝗜𝗡𝗩𝗘𝗦𝗧𝗜𝗠𝗘𝗡𝗧𝗢𝗦",
    "┃",
    `┣› Aplicações: ${list.length} • prontas ${ready}`,
    `┣› Capital aplicado: ${formatRayGold(applied)}`,
    `┣› Retorno previsto: ${formatRayGold(expected)}`,
    `┣› Banco livre: ${formatRayGold(player.economy?.bank || 0)}`,
    "┃",
    `┣› Rayssa: ${contractIsActive(player, "investments") ? `🟢 ${remainingContract(player, "investments")}` : "⚪ sem contrato"}`,
    `┣› Perfil: ${m.serviceSettings.investments.profile}`,
    `┣› Reserva protegida: ${formatRayGold(m.serviceSettings.investments.bankReserve)}`,
    `┣› Máx. por aplicação: ${formatRayGold(m.serviceSettings.investments.maxPerOperation)}`,
    ...(recentLines(player, "investments").length ? ["┃", "┣━━━ 🧾 𝗔𝗖̧𝗢̃𝗘𝗦", ...recentLines(player, "investments").map((x) => `┣› ${x.slice(2)}`)] : []),
    "╰━━━",
  ].join("\n");
}

function buildPropertiesSummary(player) {
  const m = ensureManagementState(player), s = ensurePassiveState(player);
  const stock = s.farm.active ? compactFarmStock(player) : null;
  const next = s.farm.active ? farmNextHarvest(player) : null;
  const def = companyDef(s.company);
  return [
    "╭━━━ 🏡 𝗣𝗔𝗧𝗥𝗜𝗠𝗢̂𝗡𝗜𝗢 • 𝗥𝗔𝗬𝗦𝗦𝗔",
    "┃",
    `┣› Rayssa: ${contractIsActive(player, "properties") ? `🟢 ${remainingContract(player, "properties")}` : "⚪ sem contrato"}`,
    "┃",
    `┣› 🌾 Fazenda: ${s.farm.active ? `Nv.${s.farm.level} • ${s.farm.plots.length} canteiros • armazém ${stock.usage.total}/${stock.capacity}` : "não possui"}`,
    ...(s.farm.active && next ? [`┣› ⏳ Próxima colheita: ${next.ready ? "agora" : `${Math.ceil(next.ms / MIN)}min`}`] : []),
    `┣› 🏢 Empresa: ${s.company.active && def ? `${def.name} Nv.${s.company.level} • caixa ${formatRayGold(s.company.pending)}` : "não possui"}`,
    "┃",
    `┣› Venda automática: ${m.serviceSettings.properties.autoSellPct}%`,
    `┣› Orçamento autorizado: ${formatRayGold(m.serviceSettings.properties.autoSpendLimit)}`,
    `┣› Gasto no contrato: ${formatRayGold(m.contracts.properties.spent)}`,
    ...(recentLines(player, "properties").length ? ["┃", "┣━━━ 🧾 𝗨́𝗟𝗧𝗜𝗠𝗔𝗦 𝗔𝗖̧𝗢̃𝗘𝗦", ...recentLines(player, "properties").map((x) => `┣› ${x.slice(2)}`)] : []),
    "╰━━━",
  ].join("\n");
}

function buildServiceReport(player, area) {
  const key = serviceKey(area) || norm(area);
  if (key === "finance") return buildFinanceReport(player);
  if (key === "investments") return buildInvestmentManagementReport(player);
  if (key === "properties") return buildPropertiesSummary(player);
  return buildCenter(player);
}

export {
  SERVICE_DEFS,
  serviceKey,
  ensureManagementState,
  contractIsActive,
  remainingContract,
  hireService,
  cancelService,
  processRayssaManagement,
  consumeServiceInbox,
  buildCenter,
  buildServiceReport,
  buildFinanceReport,
  buildInvestmentManagementReport,
  buildPropertiesSummary,
  setPropertyAutoSpend,
  setPropertyReserve,
  setFinanceTarget,
  setInvestmentProfile,
  setInvestmentMax,
  setInvestmentReserve,
  recordServiceAction,
};
