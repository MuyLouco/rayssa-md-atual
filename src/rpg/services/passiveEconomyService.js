import {
  FARM_CONFIG, FARM_CROPS, COMPANY_CONFIG, COMPANY_TYPES,
  MANAGER_PLANS, MANAGER_PROFILES,
  cropByQuery, companyByQuery, managerPlanByHours,
  farmWarehouseCapacity, farmPlotCapacity,
  farmUpgradeCost, companyUpgradeCost,
} from "../config/passive.config.js";
import {
  ensureInvestmentState, investedPrincipal,
} from "./investmentService.js";
import { addGold, addBankGold, removeGold } from "./financeService.js";
import { saveData } from "./persistenceService.js";
import { formatRayGold } from "../config/raycity.config.js";

const HOUR = 60 * 60 * 1000;
const MIN = 60 * 1000;
const DAY = 24 * HOUR;
const MAX_MANAGER_EVENTS_PER_SYNC = 600;

const n = (v, d = 0) => Number.isFinite(Number(v)) ? Number(v) : d;
const clamp = (v, min, max) => Math.max(min, Math.min(max, Number(v) || 0));

function defaultPassive(now = Date.now()) {
  return {
    version: 2,
    farm: {
      active: false,
      level: 0,
      purchasedAt: null,
      lastSyncAt: now,
      // Campos V10 preservados para migração/compatibilidade.
      pending: 0,
      treasury: 0,
      totalGross: 0,
      totalCosts: 0,
      totalProfit: 0,
      totalCollected: 0,
      cycles: 0,
      autoUpgrades: 0,
      // Fazenda V11.
      systemVersion: 2,
      focus: "milho",
      warehouse: { seeds: {}, produce: {} },
      plots: [],
      nextPlotId: 1,
      totalSeedSpent: 0,
      totalSalesRevenue: 0,
      totalSoldUnits: 0,
      totalHarvestUnits: 0,
      totalManualSales: 0,
      blockedReason: null,
      migratedAt: null,
    },
    company: {
      active: false, type: null, level: 0, openedAt: null, lastSyncAt: now,
      pending: 0, treasury: 0, totalGross: 0, totalCosts: 0,
      totalProfit: 0, totalCollected: 0, cycles: 0, autoUpgrades: 0,
    },
    manager: {
      active: false,
      hiredAt: null,
      expiresAt: null,
      planHours: 0,
      profile: "operacional",
      // Nesta fase só fazenda é administrável. Empresa/investimentos continuam
      // aparecendo em relatórios, mas não recebem ações automáticas.
      scopes: { farm: true, company: false, investments: false },
      settings: {
        autoSellPct: FARM_CONFIG.defaultAutoSellPct,
        farmReinvestPct: 0,
        companyReinvestPct: 0,
      },
      totalPaid: 0,
      totalPayout: 0,
      totalReinvested: 0,
      totalInvestmentProfit: 0,
      actions: 0,
      lastActionAt: null,
      currentSession: null,
      history: [],
      pendingDecision: null,
      pauseFarmUntil: 0,
      lastMarketPromptAt: 0,
    },
    events: [],
  };
}

function mergeMissing(target, defaults) {
  for (const [k, v] of Object.entries(defaults)) {
    if (target[k] === undefined || target[k] === null) target[k] = structuredClone(v);
    else if (v && typeof v === "object" && !Array.isArray(v) && typeof target[k] === "object" && !Array.isArray(target[k])) mergeMissing(target[k], v);
  }
  return target;
}

function migratePassiveV11(player, now = Date.now()) {
  player.rayCity ||= {};
  player.rayCity.passive ||= defaultPassive(now);
  const s = player.rayCity.passive;
  mergeMissing(s, defaultPassive(now));

  const f = s.farm;
  if (Number(f.systemVersion || 0) < 2) {
    // Não converte as horas antigas em produção grátis. Mantém qualquer Gold
    // V10 já pendente, mas daqui pra frente a fazenda exige insumo/plantio.
    f.systemVersion = 2;
    f.focus ||= "milho";
    f.warehouse ||= { seeds: {}, produce: {} };
    f.warehouse.seeds ||= {};
    f.warehouse.produce ||= {};
    f.plots = Array.isArray(f.plots) ? f.plots : [];
    f.nextPlotId = Math.max(1, Number(f.nextPlotId || 1));
    f.blockedReason = null;
    f.lastSyncAt = now;
    f.migratedAt = now;
  }

  const m = s.manager;
  m.scopes ||= {};
  m.scopes.farm = m.scopes.farm !== false;
  m.scopes.company = false;
  m.scopes.investments = false;
  m.profile = "operacional";
  m.settings ||= {};
  m.settings.autoSellPct = clamp(
    m.settings.autoSellPct ?? FARM_CONFIG.defaultAutoSellPct,
    0,
    FARM_CONFIG.maxAutoSellPct,
  );
  m.settings.farmReinvestPct = 0;
  m.settings.companyReinvestPct = 0;
  m.history = Array.isArray(m.history) ? m.history : [];
  m.currentSession ||= null;
  m.pendingDecision ||= null;
  m.pauseFarmUntil = n(m.pauseFarmUntil, 0);

  // Migração suave de um contrato V10 (dias) que ainda estivesse ativo:
  // preserva no máximo 6h restantes e converte para o modelo horário, sem
  // permitir que uma contratação antiga automatize a fazenda por dias.
  if (m.active && !m.currentSession && Number(m.expiresAt || 0) > now && !m.hourlyMigrationV11) {
    const legacyHours = Math.max(1, Math.min(6, Math.ceil((Number(m.expiresAt) - now) / HOUR)));
    m.planHours = legacyHours;
    m.hiredAt = now;
    m.expiresAt = now + legacyHours * HOUR;
    m.currentSession = {
      id: `legacy-${now}-${String(player.id || "p").slice(-6)}`,
      startedAt: now, expiresAt: m.expiresAt, plannedHours: legacyHours, salary: 0, legacyConverted: true,
      seedsUsed: 0, inputCost: 0, harvestedUnits: 0, soldUnits: 0, keptUnits: 0, salesRevenue: 0,
      manualDecisionSales: 0, planted: 0, harvestedPlots: 0, stops: [], lastStopReason: null,
    };
    m.hourlyMigrationV11 = true;
  }

  s.version = 2;
  return s;
}

function ensurePassiveState(player) {
  return migratePassiveV11(player);
}

function addEvent(player, area, type, data = {}, at = Date.now()) {
  const s = ensurePassiveState(player);
  s.events.unshift({ at, area, type, ...data });
  if (s.events.length > 120) s.events.length = 120;
}

function managerProfile() {
  return MANAGER_PROFILES.operacional;
}

function managerIsActive(player, at = Date.now()) {
  const m = ensurePassiveState(player).manager;
  return !!(m.active && Number(m.expiresAt || 0) > at);
}

function managerCanManage(player, area, at = Date.now()) {
  if (area !== "farm") return false;
  const m = ensurePassiveState(player).manager;
  return managerIsActive(player, at) && m.scopes?.farm !== false;
}

function companyDef(company) {
  return COMPANY_TYPES.find((x) => x.key === company?.type) || null;
}

function moneyVariation() {
  return 0.91 + Math.random() * 0.18;
}

function companyCycleValue(company) {
  const def = companyDef(company);
  if (!def) return { gross: 0, costs: 0, net: 0 };
  const lvl = Math.max(1, n(company.level, 1));
  const gross = Math.max(1, Math.floor(def.grossPerHour * (1 + (lvl - 1) * 0.31) * moneyVariation()));
  const costs = Math.floor(gross * def.operatingPct / 100);
  return { gross, costs, net: Math.max(0, gross - costs) };
}

function cyclesWindow(lastSyncAt, now, cycleMs, capHours) {
  const last = n(lastSyncAt, now);
  if (now <= last || cycleMs <= 0) return { count: 0, start: last, capped: false };
  const elapsed = now - last;
  const cappedMs = Math.min(elapsed, capHours * HOUR);
  return {
    count: Math.floor(cappedMs / cycleMs),
    start: last,
    capped: elapsed > capHours * HOUR,
  };
}

// ─────────────────────────────────────────────────────────────
// Fazenda V11
// ─────────────────────────────────────────────────────────────

function stable01(input) {
  const text = String(input || "");
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

function cropForFarm(farm, query) {
  const crop = cropByQuery(query);
  if (!crop) return null;
  if (Number(farm?.level || 0) < crop.unlockLevel) return null;
  return crop;
}

function marketFactor(crop, at = Date.now()) {
  const hourKey = Math.floor(Number(at || Date.now()) / HOUR);
  const r = stable01(`${crop.key}:${hourKey}:raycity-market`);
  return FARM_CONFIG.marketMinFactor + r * (FARM_CONFIG.marketMaxFactor - FARM_CONFIG.marketMinFactor);
}

function cropMarketPrice(crop, at = Date.now()) {
  return Math.max(1, Math.round(crop.baseSellPrice * marketFactor(crop, at)));
}

function cropYield(player, plot) {
  const crop = cropByQuery(plot.crop);
  if (!crop) return 0;
  const r = stable01(`${player.id}:${plot.id}:${plot.readyAt}:${crop.key}`);
  return crop.yieldMin + Math.floor(r * (crop.yieldMax - crop.yieldMin + 1));
}

function warehouseCount(farm) {
  const seeds = Object.values(farm.warehouse?.seeds || {}).reduce((a, v) => a + Math.max(0, Math.floor(n(v))), 0);
  const produce = Object.values(farm.warehouse?.produce || {}).reduce((a, v) => a + Math.max(0, Math.floor(n(v))), 0);
  return { seeds, produce, total: seeds + produce };
}

function warehouseFree(farm) {
  return Math.max(0, farmWarehouseCapacity(farm) - warehouseCount(farm).total);
}

function addStock(map, key, qty) {
  const q = Math.max(0, Math.floor(n(qty)));
  if (!q) return 0;
  map[key] = Math.max(0, Math.floor(n(map[key]))) + q;
  return q;
}

function removeStock(map, key, qty) {
  const have = Math.max(0, Math.floor(n(map[key])));
  const q = Math.min(have, Math.max(0, Math.floor(n(qty))));
  if (!q) return 0;
  map[key] = have - q;
  if (map[key] <= 0) delete map[key];
  return q;
}

function plotsReady(farm, at = Date.now()) {
  return (farm.plots || []).filter((x) => Number(x.readyAt || 0) <= at);
}

function freePlots(farm) {
  return Math.max(0, farmPlotCapacity(farm) - (farm.plots?.length || 0));
}

function startManagerSession(player, plan, price, now) {
  const m = ensurePassiveState(player).manager;
  if (m.currentSession) {
    m.history.unshift({ ...m.currentSession, archivedAt: now });
    if (m.history.length > 8) m.history.length = 8;
  }
  m.currentSession = {
    id: `${now}-${String(player.id || "p").slice(-6)}`,
    startedAt: now,
    expiresAt: now + plan.hours * HOUR,
    plannedHours: plan.hours,
    salary: price,
    seedsUsed: 0,
    inputCost: 0,
    harvestedUnits: 0,
    soldUnits: 0,
    keptUnits: 0,
    salesRevenue: 0,
    manualDecisionSales: 0,
    planted: 0,
    harvestedPlots: 0,
    stops: [],
    lastStopReason: null,
  };
  return m.currentSession;
}


function activateFarmManagerSession(player, hours, price = 0, { now = Date.now() } = {}) {
  const m = ensurePassiveState(player).manager;
  const h = Math.max(1, Math.min(6, Math.floor(n(hours, 1))));
  const plan = { hours: h, price: Math.max(0, Math.floor(n(price))) };
  m.active = true;
  m.hiredAt = now;
  m.expiresAt = now + h * HOUR;
  m.planHours = h;
  m.profile = "operacional";
  m.scopes ||= {};
  m.scopes.farm = true;
  m.totalPaid = n(m.totalPaid) + plan.price;
  m.pendingDecision = null;
  m.pauseFarmUntil = 0;
  startManagerSession(player, plan, plan.price, now);
  fillManagerPlots(player, now);
  return { ok: true, plan, expiresAt: m.expiresAt };
}

function pendingDecisionText(player) {
  const s = ensurePassiveState(player), f = s.farm, m = s.manager;
  const d = m.pendingDecision;
  if (!d) return null;
  if (d.type === "warehouse_full") {
    return `📦 O armazém chegou no limite. Posso vender ${d.suggestedQty || "uma parte"} do estoque para liberar espaço?\n1️⃣ Vender • 2️⃣ Manter guardado`;
  }
  if (d.type === "market_spike") {
    const crop = cropByQuery(d.crop);
    return `📈 ${crop?.name || "A produção"} valorizou no mercado. Posso aproveitar e vender mais ${d.suggestedQty || "uma parte"}?\n1️⃣ Vender • 2️⃣ Segurar`;
  }
  if (d.type === "no_seeds") {
    const crop = cropByQuery(d.crop);
    const qty = Math.max(5, Math.floor(n(d.suggestedQty, 20)));
    const cost = crop ? qty * crop.seedPrice : 0;
    return `🌱 Acabaram as sementes de ${crop?.name || d.crop}. Posso repor ${qty} por ${formatRayGold(cost)}?\n1️⃣ Comprar • 2️⃣ Deixar a produção parada`;
  }
  if (d.type === "farm_upgrade") {
    return `⬆️ A fazenda está pronta para crescer para o Nv.${d.nextLevel}. O upgrade custa ${formatRayGold(d.cost)}.\n1️⃣ Melhorar • 2️⃣ Agora não`;
  }
  if (d.type === "company_upgrade") {
    return `🏢 A empresa pode subir para o Nv.${d.nextLevel} por ${formatRayGold(d.cost)}.\n1️⃣ Melhorar • 2️⃣ Agora não`;
  }
  return null;
}

function setPendingDecision(player, decision) {
  const m = ensurePassiveState(player).manager;
  if (m.pendingDecision) return m.pendingDecision;
  m.pendingDecision = {
    id: `${Date.now()}-${Math.floor(Math.random() * 9999)}`,
    createdAt: Date.now(),
    notifiedAt: null,
    ...decision,
  };
  return m.pendingDecision;
}

async function consumeManagerDecisionAlert(player) {
  const m = ensurePassiveState(player).manager;
  const d = m.pendingDecision;
  if (!d || d.notifiedAt) return null;
  const text = pendingDecisionText(player);
  if (!text) return null;
  d.notifiedAt = Date.now();
  await saveData({ critical: true });
  return text;
}

function clearDecisionIfRestocked(player, cropKey) {
  const m = ensurePassiveState(player).manager;
  if (m.pendingDecision?.type === "no_seeds" && m.pendingDecision.crop === cropKey) {
    m.pendingDecision = null;
  }
}

function plantOne(player, crop, at, source = "manual") {
  const s = ensurePassiveState(player), f = s.farm, m = s.manager;
  if (!f.active || freePlots(f) <= 0) return { ok: false, reason: "plots" };
  if (Number(f.level || 0) < crop.unlockLevel) return { ok: false, reason: "level", level: crop.unlockLevel };
  if (n(f.warehouse.seeds[crop.key]) <= 0) return { ok: false, reason: "seeds" };

  removeStock(f.warehouse.seeds, crop.key, 1);
  const id = Math.max(1, Number(f.nextPlotId || 1));
  f.nextPlotId = id + 1;
  f.plots.push({
    id, crop: crop.key, plantedAt: at, readyAt: at + crop.cycleMinutes * MIN, source,
    managerSessionId: source === "manager" ? (m.currentSession?.id || null) : null,
  });

  if (source === "manager" && m.currentSession) {
    m.currentSession.seedsUsed += 1;
    m.currentSession.inputCost += crop.seedPrice;
    m.currentSession.planted += 1;
  }
  addEvent(player, "farm", "plant", { crop: crop.key, source }, at);
  return { ok: true, plotId: id };
}

function fillManagerPlots(player, at) {
  const s = ensurePassiveState(player), f = s.farm, m = s.manager;
  if (!managerCanManage(player, "farm", at)) return { planted: 0 };
  if (Number(m.pauseFarmUntil || 0) > at) return { planted: 0, blocked: "paused_by_user" };
  if (m.pendingDecision?.type === "warehouse_full") return { planted: 0, blocked: "warehouse_full" };

  const crop = cropForFarm(f, f.focus) || cropForFarm(f, "milho");
  if (!crop) return { planted: 0, blocked: "crop_locked" };
  let planted = 0;
  while (freePlots(f) > 0 && n(f.warehouse.seeds[crop.key]) > 0) {
    const r = plantOne(player, crop, at, "manager");
    if (!r.ok) break;
    planted += 1;
  }
  if (freePlots(f) > 0 && n(f.warehouse.seeds[crop.key]) <= 0) {
    f.blockedReason = "no_seeds";
    if (m.currentSession && m.currentSession.lastStopReason !== "no_seeds") {
      m.currentSession.stops.push({ at, reason: "no_seeds", crop: crop.key });
      m.currentSession.lastStopReason = "no_seeds";
    }
    setPendingDecision(player, { type: "no_seeds", crop: crop.key, suggestedQty: 20 });
  } else if (planted > 0) {
    f.blockedReason = null;
  }
  return { planted };
}

function maybeMarketDecision(player, crop, at) {
  const s = ensurePassiveState(player), f = s.farm, m = s.manager;
  if (m.pendingDecision) return;
  if (at - Number(m.lastMarketPromptAt || 0) < 2 * HOUR) return;
  const factor = marketFactor(crop, at);
  const stored = n(f.warehouse.produce[crop.key]);
  if (factor >= FARM_CONFIG.marketDecisionFactor && stored >= 20) {
    m.lastMarketPromptAt = at;
    setPendingDecision(player, {
      type: "market_spike",
      crop: crop.key,
      factor: Number(factor.toFixed(3)),
      suggestedQty: Math.max(5, Math.floor(stored * 0.25)),
    });
  }
}

async function processManagerFarm(player, { groupId, now = Date.now(), allowIncome = true } = {}) {
  const s = ensurePassiveState(player), f = s.farm, m = s.manager;
  if (!f.active || !m.active) return { changed: false };

  const contractEnd = Math.min(now, Number(m.expiresAt || 0));
  if (!Number.isFinite(contractEnd) || contractEnd <= 0) return { changed: false };

  let changed = false;
  let totalRevenue = 0;
  let iterations = 0;

  if (Number(m.pauseFarmUntil || 0) > now) {
    if (Number(m.expiresAt || 0) <= now) { m.active = false; changed = true; }
    return { changed, paused: true, reason: "user_pause" };
  }

  if (!allowIncome) {
    if (Number(m.expiresAt || 0) <= now) {
      m.active = false;
      changed = true;
    }
    return { changed, paused: true };
  }

  // Se começou um contrato com canteiros livres, usa somente o estoque que
  // o próprio jogador abasteceu. Nenhuma compra acontece aqui.
  const plantedNow = fillManagerPlots(player, Math.min(now, Math.max(n(m.hiredAt, now), n(f.lastSyncAt, now))));
  if (plantedNow.planted) changed = true;

  while (iterations++ < MAX_MANAGER_EVENTS_PER_SYNC) {
    const ready = (f.plots || [])
      .filter((x) => Number(x.readyAt || 0) <= contractEnd)
      .sort((a, b) => Number(a.readyAt || 0) - Number(b.readyAt || 0));
    if (!ready.length) break;

    const plot = ready[0];
    const at = Number(plot.readyAt || contractEnd);
    const crop = cropByQuery(plot.crop);
    if (!crop) {
      f.plots = f.plots.filter((x) => x.id !== plot.id);
      changed = true;
      continue;
    }

    const yieldQty = cropYield(player, plot);
    const autoSellPct = clamp(m.settings.autoSellPct, 0, FARM_CONFIG.maxAutoSellPct);
    const sellQty = autoSellPct > 0 ? Math.min(yieldQty, Math.floor(yieldQty * autoSellPct / 100)) : 0;
    const keepQty = Math.max(0, yieldQty - sellQty);

    // Não vende além do que o usuário permitiu só para abrir espaço.
    if (warehouseFree(f) < keepQty) {
      f.blockedReason = "warehouse_full";
      if (m.currentSession && m.currentSession.lastStopReason !== "warehouse_full") {
        m.currentSession.stops.push({ at, reason: "warehouse_full", crop: crop.key });
        m.currentSession.lastStopReason = "warehouse_full";
      }
      setPendingDecision(player, {
        type: "warehouse_full",
        crop: crop.key,
        suggestedQty: Math.max(5, Math.ceil(farmWarehouseCapacity(f) * 0.2)),
      });
      changed = true;
      break;
    }

    f.plots = f.plots.filter((x) => x.id !== plot.id);
    addStock(f.warehouse.produce, crop.key, keepQty);
    const unitPrice = cropMarketPrice(crop, at);
    const revenue = sellQty * unitPrice;
    totalRevenue += revenue;

    f.totalHarvestUnits += yieldQty;
    f.totalSoldUnits += sellQty;
    f.totalSalesRevenue += revenue;
    f.cycles += 1;
    f.totalGross += revenue;
    f.totalProfit += Math.max(0, revenue - crop.seedPrice);

    if (m.currentSession) {
      // Se o plantio veio de antes deste contrato, inclui o custo-base da
      // semente neste relatório para o lucro não parecer artificialmente maior.
      if (plot.managerSessionId !== m.currentSession.id) {
        m.currentSession.seedsUsed += 1;
        m.currentSession.inputCost += crop.seedPrice;
      }
      m.currentSession.harvestedUnits += yieldQty;
      m.currentSession.soldUnits += sellQty;
      m.currentSession.keptUnits += keepQty;
      m.currentSession.salesRevenue += revenue;
      m.currentSession.harvestedPlots += 1;
      m.currentSession.lastStopReason = null;
    }

    m.actions += 1;
    m.lastActionAt = at;
    f.blockedReason = null;
    addEvent(player, "farm", "manager_harvest", {
      crop: crop.key, yield: yieldQty, sold: sellQty, kept: keepQty,
      unitPrice, revenue,
    }, at);
    maybeMarketDecision(player, crop, at);
    changed = true;

    // Replanta no instante da colheita, se ainda houver contrato e insumo.
    if (at < Number(m.expiresAt || 0)) fillManagerPlots(player, at);
  }

  if (totalRevenue > 0) {
    await addBankGold(null, player, totalRevenue, {
      reason: "fazenda_vendas_gerente", category: "passive", groupId, save: false,
    });
    m.totalPayout += totalRevenue;
  }

  if (iterations >= MAX_MANAGER_EVENTS_PER_SYNC) {
    f.blockedReason = "sync_limit";
    setPendingDecision(player, { type: "sync_limit" });
    changed = true;
  }

  f.lastSyncAt = now;
  if (Number(m.expiresAt || 0) <= now) {
    m.active = false;
    addEvent(player, "manager", "expired", { hours: m.planHours || 0 }, Number(m.expiresAt || now));
    changed = true;
  }

  return { changed, revenue: totalRevenue };
}

async function stockFarmSeeds(player, cropQuery, qty, { groupId } = {}) {
  const s = ensurePassiveState(player), f = s.farm;
  if (!f.active) return { ok: false, reason: "notOwned" };
  const crop = cropByQuery(cropQuery);
  if (!crop) return { ok: false, reason: "crop" };
  if (Number(f.level || 0) < crop.unlockLevel) return { ok: false, reason: "level", level: crop.unlockLevel, crop };
  const amount = Math.max(1, Math.min(500, Math.floor(n(qty, 0))));
  if (!amount) return { ok: false, reason: "qty" };
  if (warehouseFree(f) < amount) return { ok: false, reason: "space", free: warehouseFree(f), capacity: farmWarehouseCapacity(f) };
  const cost = crop.seedPrice * amount;
  const pay = await removeGold(null, player, cost, { reason: `fazenda_sementes_${crop.key}`, category: "property", groupId, save: false });
  if (!pay.ok) return { ok: false, reason: "gold", cost };
  addStock(f.warehouse.seeds, crop.key, amount);
  f.totalSeedSpent += cost;
  clearDecisionIfRestocked(player, crop.key);
  if (managerIsActive(player) && f.focus === crop.key) fillManagerPlots(player, Date.now());
  addEvent(player, "farm", "stock_seeds", { crop: crop.key, qty: amount, amount: cost }, Date.now());
  await saveData({ critical: true });
  return { ok: true, crop, qty: amount, cost, stock: n(f.warehouse.seeds[crop.key]) };
}

async function manualPlantFarm(player, cropQuery, qty = 1) {
  const s = ensurePassiveState(player), f = s.farm;
  if (!f.active) return { ok: false, reason: "notOwned" };
  const crop = cropByQuery(cropQuery);
  if (!crop) return { ok: false, reason: "crop" };
  if (Number(f.level || 0) < crop.unlockLevel) return { ok: false, reason: "level", level: crop.unlockLevel, crop };
  const wanted = Math.max(1, Math.min(50, Math.floor(n(qty, 1))));
  let planted = 0;
  const now = Date.now();
  while (planted < wanted && freePlots(f) > 0 && n(f.warehouse.seeds[crop.key]) > 0) {
    const r = plantOne(player, crop, now, "manual");
    if (!r.ok) break;
    planted += 1;
  }
  if (!planted) {
    if (freePlots(f) <= 0) return { ok: false, reason: "plots" };
    return { ok: false, reason: "seeds", crop };
  }
  f.focus = crop.key;
  await saveData({ critical: true });
  return { ok: true, crop, planted, readyAt: now + crop.cycleMinutes * MIN };
}

async function harvestFarm(player) {
  const s = ensurePassiveState(player), f = s.farm;
  if (!f.active) return { ok: false, reason: "notOwned" };
  const ready = plotsReady(f, Date.now()).sort((a, b) => a.readyAt - b.readyAt);
  if (!ready.length) return { ok: false, reason: "notReady" };
  const harvested = {};
  let harvestedPlots = 0;
  let blocked = 0;
  for (const plot of ready) {
    const crop = cropByQuery(plot.crop);
    if (!crop) continue;
    const qty = cropYield(player, plot);
    if (warehouseFree(f) < qty) { blocked += 1; continue; }
    f.plots = f.plots.filter((x) => x.id !== plot.id);
    addStock(f.warehouse.produce, crop.key, qty);
    harvested[crop.key] = n(harvested[crop.key]) + qty;
    harvestedPlots += 1;
    f.totalHarvestUnits += qty;
    f.cycles += 1;
    addEvent(player, "farm", "manual_harvest", { crop: crop.key, yield: qty }, Date.now());
  }
  if (!harvestedPlots) return { ok: false, reason: "space", blocked, free: warehouseFree(f) };
  await saveData({ critical: true });
  return { ok: true, harvested, harvestedPlots, blocked };
}

async function sellFarmProduce(player, cropQuery, qty, { groupId, toBank = false, managerDecision = false } = {}) {
  const s = ensurePassiveState(player), f = s.farm, m = s.manager;
  if (!f.active) return { ok: false, reason: "notOwned" };
  const crop = cropByQuery(cropQuery);
  if (!crop) return { ok: false, reason: "crop" };
  const have = Math.max(0, Math.floor(n(f.warehouse.produce[crop.key])));
  if (!have) return { ok: false, reason: "empty", crop };
  const raw = String(qty ?? "").toLowerCase();
  const amount = raw === "tudo" || raw === "all" || !raw ? have : Math.max(1, Math.min(have, Math.floor(n(qty, 0))));
  if (!amount) return { ok: false, reason: "qty" };
  const unitPrice = cropMarketPrice(crop, Date.now());
  const revenue = amount * unitPrice;
  removeStock(f.warehouse.produce, crop.key, amount);
  if (!managerDecision && managerIsActive(player) && String(f.blockedReason || "").startsWith("warehouse_full")) {
    m.pauseFarmUntil = 0;
    m.pendingDecision = null;
    f.blockedReason = null;
  }
  f.totalSoldUnits += amount;
  f.totalSalesRevenue += revenue;
  if (!managerDecision) f.totalManualSales += revenue;
  if (toBank) await addBankGold(null, player, revenue, { reason: "fazenda_venda_gerente", category: "passive", groupId, save: false });
  else await addGold(null, player, revenue, { reason: "fazenda_venda", category: "passive", groupId, save: false });
  addEvent(player, "farm", managerDecision ? "manager_decision_sale" : "manual_sale", { crop: crop.key, qty: amount, unitPrice, revenue }, Date.now());
  await saveData({ critical: true });
  return { ok: true, crop, qty: amount, unitPrice, revenue };
}

async function setFarmFocus(player, cropQuery) {
  const s = ensurePassiveState(player), f = s.farm;
  if (!f.active) return { ok: false, reason: "notOwned" };
  const crop = cropByQuery(cropQuery);
  if (!crop) return { ok: false, reason: "crop" };
  if (Number(f.level || 0) < crop.unlockLevel) return { ok: false, reason: "level", level: crop.unlockLevel, crop };
  f.focus = crop.key;
  addEvent(player, "farm", "focus", { crop: crop.key }, Date.now());
  await saveData({ critical: true });
  return { ok: true, crop };
}

async function setManagerAutoSell(player, pct) {
  const s = ensurePassiveState(player), m = s.manager;
  const value = clamp(Math.floor(n(pct)), 0, FARM_CONFIG.maxAutoSellPct);
  m.settings.autoSellPct = value;
  if (m.serviceSettings?.properties) m.serviceSettings.properties.autoSellPct = value;
  addEvent(player, "manager", "permission_sell", { pct: value }, Date.now());
  await saveData({ critical: true });
  return { ok: true, pct: value };
}

async function resolveManagerDecision(player, choice, { groupId } = {}) {
  const s = ensurePassiveState(player), f = s.farm, m = s.manager;
  const d = m.pendingDecision;
  if (!d) return { ok: false, reason: "none" };
  const raw = String(choice || "").toLowerCase().trim();
  const yes = ["1", "sim", "s", "vender", "vende", "pode", "autorizar", "autorizo", "comprar", "compra", "melhorar", "melhora"].includes(raw);
  const no = ["2", "nao", "não", "n", "parar", "manter", "guarda", "guardar", "agora nao", "agora não"].includes(raw);
  if (!yes && !no) return { ok: false, reason: "choice", decision: d };

  if (no) {
    m.pendingDecision = null;
    if (d.type === "warehouse_full") {
      m.pauseFarmUntil = Number(m.expiresAt || Date.now());
      f.blockedReason = "warehouse_full_declined";
    }
    addEvent(player, "manager", "decision_declined", { type: d.type }, Date.now());
    await saveData({ critical: true });
    return { ok: true, action: "declined", decision: d };
  }

  if (d.type === "no_seeds") {
    const crop = cropByQuery(d.crop) || cropByQuery(f.focus);
    if (!crop) return { ok: false, reason: "crop", decision: d };
    const qty = Math.max(5, Math.floor(n(d.suggestedQty, 20)));
    const r = await stockFarmSeeds(player, crop.key, qty, { groupId });
    if (!r.ok) return { ok: false, reason: r.reason || "restock", decision: d, detail: r };
    m.pendingDecision = null;
    f.blockedReason = null;
    if (managerIsActive(player)) fillManagerPlots(player, Date.now());
    addEvent(player, "manager", "decision_accepted", { type: d.type, crop: crop.key, qty: r.qty, cost: r.cost }, Date.now());
    await saveData({ critical: true });
    return { ok: true, action: "restocked", decision: d, restock: r };
  }

  if (d.type === "farm_upgrade") {
    m.pendingDecision = null;
    const r = await upgradeFarm(player, { groupId });
    if (!r.ok) return { ok: false, reason: r.reason || "upgrade", decision: d, detail: r };
    addEvent(player, "manager", "decision_accepted", { type: d.type, level: r.level, cost: r.cost }, Date.now());
    await saveData({ critical: true });
    return { ok: true, action: "farm_upgraded", decision: d, upgrade: r };
  }

  if (d.type === "company_upgrade") {
    m.pendingDecision = null;
    const r = await upgradeCompany(player, { groupId });
    if (!r.ok) return { ok: false, reason: r.reason || "upgrade", decision: d, detail: r };
    addEvent(player, "manager", "decision_accepted", { type: d.type, level: r.level, cost: r.cost }, Date.now());
    await saveData({ critical: true });
    return { ok: true, action: "company_upgraded", decision: d, upgrade: r };
  }

  if (!["warehouse_full", "market_spike"].includes(d.type)) {
    return { ok: false, reason: "manual_required", decision: d };
  }

  const crop = cropByQuery(d.crop) || cropByQuery(f.focus);
  if (!crop) return { ok: false, reason: "crop" };
  const have = n(f.warehouse.produce[crop.key]);
  if (!have) {
    m.pendingDecision = null;
    await saveData({ critical: true });
    return { ok: false, reason: "empty", decision: d };
  }
  const qty = Math.min(have, Math.max(1, Math.floor(n(d.suggestedQty, Math.ceil(have * 0.25)))));
  const sale = await sellFarmProduce(player, crop.key, qty, { groupId, toBank: true, managerDecision: true });
  if (!sale.ok) return { ok: false, reason: sale.reason || "sale", decision: d };
  if (m.currentSession) {
    m.currentSession.manualDecisionSales += sale.revenue;
    m.currentSession.salesRevenue += sale.revenue;
    m.currentSession.soldUnits += sale.qty;
  }
  m.pendingDecision = null;
  f.blockedReason = null;
  addEvent(player, "manager", "decision_accepted", { type: d.type, crop: crop.key, qty: sale.qty, revenue: sale.revenue }, Date.now());
  if (managerIsActive(player)) fillManagerPlots(player, Date.now());
  await saveData({ critical: true });
  return { ok: true, action: "sold", decision: d, sale };
}

function farmMarketSnapshot(player, at = Date.now()) {
  const f = ensurePassiveState(player).farm;
  return FARM_CROPS.map((crop) => ({
    ...crop,
    unlocked: Number(f.level || 0) >= crop.unlockLevel,
    priceNow: cropMarketPrice(crop, at),
    factor: marketFactor(crop, at),
  }));
}

function farmNextHarvest(player, now = Date.now()) {
  const f = ensurePassiveState(player).farm;
  if (!f.plots?.length) return null;
  const next = [...f.plots].sort((a, b) => a.readyAt - b.readyAt)[0];
  return { ...next, ms: Math.max(0, Number(next.readyAt || 0) - now), ready: Number(next.readyAt || 0) <= now };
}

function compactFarmStock(player) {
  const f = ensurePassiveState(player).farm;
  const seeds = FARM_CROPS.map((c) => ({ crop: c, qty: n(f.warehouse.seeds[c.key]) })).filter((x) => x.qty > 0);
  const produce = FARM_CROPS.map((c) => ({ crop: c, qty: n(f.warehouse.produce[c.key]) })).filter((x) => x.qty > 0);
  return { seeds, produce, usage: warehouseCount(f), capacity: farmWarehouseCapacity(f), free: warehouseFree(f) };
}

// ─────────────────────────────────────────────────────────────
// Empresa (mantida manual nesta fase)
// ─────────────────────────────────────────────────────────────

async function processCompany(player, { now, allowIncome }) {
  const s = ensurePassiveState(player), c = s.company;
  if (!c.active) { c.lastSyncAt = now; return { changed: false }; }
  const cycleMs = COMPANY_CONFIG.cycleMinutes * MIN;
  const w = cyclesWindow(c.lastSyncAt, now, cycleMs, COMPANY_CONFIG.manualOfflineCapHours);
  if (!w.count) return { changed: false };
  if (!allowIncome) { c.lastSyncAt = now; return { changed: true, paused: true }; }

  let gross = 0, costs = 0, net = 0;
  for (let i = 1; i <= w.count; i++) {
    const v = companyCycleValue(c);
    gross += v.gross; costs += v.costs; net += v.net; c.cycles += 1;
    c.pending += v.net;
  }
  c.totalGross += gross; c.totalCosts += costs; c.totalProfit += net;
  c.lastSyncAt = now;
  addEvent(player, "company", "production", { cycles: w.count, gross, costs, net, pendingAdded: net, capped: w.capped }, now);
  return { changed: true, cycles: w.count, pendingAdded: net };
}

async function processPassiveProgress(player, { groupId, now = Date.now(), allowIncome = true, save = true } = {}) {
  const s = ensurePassiveState(player);
  const farm = await processManagerFarm(player, { groupId, now, allowIncome });
  const company = await processCompany(player, { groupId, now, allowIncome });
  const changed = farm.changed || company.changed;
  if (changed && save) await saveData({ critical: true });
  return { changed, farm, company, investments: { changed: false } };
}

async function buyFarm(player, { groupId } = {}) {
  const s = ensurePassiveState(player), f = s.farm;
  if (f.active) return { ok: false, reason: "owned" };
  const playerLevel = Number(player.progression?.level || 1);
  if (playerLevel < FARM_CONFIG.requiredPlayerLevel) return { ok: false, reason: "level", level: FARM_CONFIG.requiredPlayerLevel };
  const pay = await removeGold(null, player, FARM_CONFIG.buyPrice, { reason: "fazenda_compra", category: "property", groupId, save: false });
  if (!pay.ok) return { ok: false, reason: "gold", cost: FARM_CONFIG.buyPrice };
  const now = Date.now();
  Object.assign(f, {
    active: true, level: 1, purchasedAt: now, lastSyncAt: now,
    pending: n(f.pending), treasury: n(f.treasury),
    systemVersion: 2, focus: "milho",
    warehouse: { seeds: {}, produce: {} }, plots: [], nextPlotId: 1,
    blockedReason: null,
  });
  addEvent(player, "farm", "purchase", { amount: FARM_CONFIG.buyPrice }, now);
  await saveData({ critical: true });
  return { ok: true, cost: FARM_CONFIG.buyPrice };
}

// Legado V10: só coleta Gold antigo que já tinha ficado pendente antes da V11.
async function collectFarm(player, { groupId } = {}) {
  const f = ensurePassiveState(player).farm;
  if (!f.active) return { ok: false, reason: "notOwned" };
  const amount = Math.floor(n(f.pending));
  if (amount <= 0) return { ok: false, reason: "empty" };
  f.pending = 0; f.totalCollected += amount;
  await addGold(null, player, amount, { reason: "fazenda_legado_v10", category: "passive", groupId, save: false });
  addEvent(player, "farm", "collect_legacy", { amount }, Date.now());
  await saveData({ critical: true });
  return { ok: true, amount };
}

async function upgradeFarm(player, { groupId } = {}) {
  const f = ensurePassiveState(player).farm;
  if (!f.active) return { ok: false, reason: "notOwned" };
  if (f.level >= FARM_CONFIG.maxLevel) return { ok: false, reason: "max" };
  const cost = farmUpgradeCost(f);
  const pay = await removeGold(null, player, cost, { reason: "fazenda_upgrade", category: "property", groupId, save: false });
  if (!pay.ok) return { ok: false, reason: "gold", cost };
  f.level += 1;
  addEvent(player, "farm", "upgrade", { amount: cost, level: f.level }, Date.now());
  await saveData({ critical: true });
  return { ok: true, cost, level: f.level, warehouse: farmWarehouseCapacity(f), plots: farmPlotCapacity(f) };
}

async function openCompany(player, typeQuery, { groupId } = {}) {
  const s = ensurePassiveState(player), c = s.company;
  if (c.active) return { ok: false, reason: "owned" };
  const def = companyByQuery(typeQuery);
  if (!def) return { ok: false, reason: "type" };
  if (Number(player.progression?.level || 1) < def.level) return { ok: false, reason: "level", level: def.level, company: def };
  const pay = await removeGold(null, player, def.price, { reason: "empresa_abertura", category: "property", groupId, save: false });
  if (!pay.ok) return { ok: false, reason: "gold", cost: def.price, company: def };
  const now = Date.now();
  Object.assign(c, { active: true, type: def.key, level: 1, openedAt: now, lastSyncAt: now, pending: 0, treasury: 0 });
  addEvent(player, "company", "open", { amount: def.price, company: def.name }, now);
  await saveData({ critical: true });
  return { ok: true, cost: def.price, company: def };
}

async function collectCompany(player, { groupId } = {}) {
  const c = ensurePassiveState(player).company;
  if (!c.active) return { ok: false, reason: "notOwned" };
  const amount = Math.floor(c.pending || 0);
  if (amount <= 0) return { ok: false, reason: "empty" };
  c.pending = 0; c.totalCollected += amount;
  await addGold(null, player, amount, { reason: "empresa_caixa", category: "passive", groupId, save: false });
  addEvent(player, "company", "collect", { amount }, Date.now());
  await saveData({ critical: true });
  return { ok: true, amount };
}

async function upgradeCompany(player, { groupId } = {}) {
  const c = ensurePassiveState(player).company;
  if (!c.active) return { ok: false, reason: "notOwned" };
  if (c.level >= COMPANY_CONFIG.maxLevel) return { ok: false, reason: "max" };
  const cost = companyUpgradeCost(c);
  const pay = await removeGold(null, player, cost, { reason: "empresa_upgrade", category: "property", groupId, save: false });
  if (!pay.ok) return { ok: false, reason: "gold", cost };
  c.level += 1;
  addEvent(player, "company", "upgrade", { amount: cost, level: c.level }, Date.now());
  await saveData({ critical: true });
  return { ok: true, cost, level: c.level };
}

async function hireManager(player, hours, { groupId } = {}) {
  const plan = managerPlanByHours(hours);
  if (!plan) return { ok: false, reason: "plan" };
  const s = ensurePassiveState(player), f = s.farm, m = s.manager;
  if (!f.active) return { ok: false, reason: "farm" };
  if (managerIsActive(player)) return { ok: false, reason: "active", remaining: remainingManager(player) };
  const focus = cropForFarm(f, f.focus) || cropForFarm(f, "milho");
  if (!focus || n(f.warehouse.seeds[focus.key]) <= 0) return { ok: false, reason: "inputs", crop: focus };
  const pay = await removeGold(null, player, plan.price, { reason: "gerente_fazenda", category: "service", groupId, save: false });
  if (!pay.ok) return { ok: false, reason: "gold", cost: plan.price };
  const now = Date.now();
  activateFarmManagerSession(player, plan.hours, plan.price, { now });
  addEvent(player, "manager", "hire", { hours: plan.hours, amount: plan.price, expiresAt: m.expiresAt }, now);
  await saveData({ critical: true });
  return { ok: true, plan, expiresAt: m.expiresAt, crop: focus };
}

// APIs legadas preservadas, mas sem dar poder automático extra.
async function setManagerProfile(player) {
  ensurePassiveState(player).manager.profile = "operacional";
  await saveData({ critical: true });
  return { ok: true, profile: MANAGER_PROFILES.operacional };
}

async function setManagerScope(player, area, enabled) {
  const key = String(area || "").toLowerCase();
  if (key !== "farm") return { ok: false, reason: "phase" };
  const m = ensurePassiveState(player).manager;
  m.scopes.farm = !!enabled;
  addEvent(player, "manager", "scope", { area: "farm", enabled: !!enabled }, Date.now());
  await saveData({ critical: true });
  return { ok: true, area: "farm", enabled: !!enabled };
}

async function setManagerReinvest() {
  return { ok: false, reason: "phase", pct: 0 };
}

function remainingManager(player, now = Date.now()) {
  const m = ensurePassiveState(player).manager;
  const ms = Math.max(0, Number(m.expiresAt || 0) - now);
  if (!ms) return "inativa";
  const totalMinutes = Math.max(1, Math.ceil(ms / MIN));
  const hours = Math.floor(totalMinutes / 60);
  const mins = totalMinutes % 60;
  if (hours) return `${hours}h${mins ? ` ${mins}min` : ""}`;
  return `${totalMinutes}min`;
}

function farmEstimatedDay(player) {
  // Compatibilidade: agora representa uma estimativa de UMA sessão de 6h,
  // e não renda automática por 24h.
  const f = ensurePassiveState(player).farm;
  if (!f.active) return 0;
  const crop = cropForFarm(f, f.focus) || FARM_CROPS[0];
  const plots = farmPlotCapacity(f);
  const cycles = Math.floor((6 * 60) / crop.cycleMinutes) * plots;
  const avgYield = (crop.yieldMin + crop.yieldMax) / 2;
  const avgSale = crop.baseSellPrice * (FARM_CONFIG.defaultAutoSellPct / 100);
  return Math.max(0, Math.floor(cycles * (avgYield * avgSale - crop.seedPrice) - MANAGER_PLANS.find((x) => x.hours === 6).price));
}

function companyEstimatedDay(player) {
  const c = ensurePassiveState(player).company, def = companyDef(c);
  if (!c.active || !def) return 0;
  const gross = def.grossPerHour * (1 + (Math.max(1, c.level) - 1) * 0.31);
  return Math.floor(gross * (1 - def.operatingPct / 100) * 24);
}

function eventsSummary(player, area, since = Date.now() - DAY) {
  const ev = ensurePassiveState(player).events.filter((e) => e.at >= since && (!area || e.area === area));
  return ev.reduce((a, e) => {
    a.net += n(e.net);
    a.revenue += n(e.revenue);
    a.collected += ["collect", "collect_legacy"].includes(e.type) ? n(e.amount) : 0;
    a.investProfit += n(e.profit);
    a.invested += n(e.invested);
    a.upgrades += n(e.upgrades);
    return a;
  }, { net: 0, revenue: 0, collected: 0, investProfit: 0, invested: 0, upgrades: 0 });
}

function formatDuration(ms) {
  const safe = Math.max(0, Math.floor(n(ms)));
  const h = Math.floor(safe / HOUR);
  const min = Math.floor((safe % HOUR) / MIN);
  if (h) return `${h}h ${min}min`;
  return `${Math.max(0, min)}min`;
}

function formatStockLines(stockList, kind) {
  if (!stockList.length) return `• ${kind}: vazio`;
  return `• ${kind}: ` + stockList.map((x) => `${x.crop.emoji} ${x.crop.name} ${x.qty}`).join(" • ");
}

function managerSessionProfit(session, player) {
  if (!session) return null;
  const f = ensurePassiveState(player).farm;
  let storedValue = 0;
  for (const crop of FARM_CROPS) {
    const qty = n(f.warehouse.produce[crop.key]);
    storedValue += qty * cropMarketPrice(crop);
  }
  const realized = session.salesRevenue - session.inputCost - session.salary;
  const potential = realized + storedValue;
  return { realized, storedValue, potential };
}

function farmProjection(player) {
  const s = ensurePassiveState(player), f = s.farm, m = s.manager;
  if (!f.active || !managerIsActive(player)) return null;
  const crop = cropForFarm(f, f.focus) || FARM_CROPS[0];
  const remainingMs = Math.max(0, Number(m.expiresAt || 0) - Date.now());
  const cyclesPerPlot = Math.floor(remainingMs / (crop.cycleMinutes * MIN));
  const plots = farmPlotCapacity(f);
  const availableSeeds = n(f.warehouse.seeds[crop.key]);
  const possibleCycles = Math.min(availableSeeds + f.plots.length, cyclesPerPlot * plots + f.plots.length);
  const avgYield = (crop.yieldMin + crop.yieldMax) / 2;
  const price = cropMarketPrice(crop);
  const sellPct = clamp(m.settings.autoSellPct, 0, FARM_CONFIG.maxAutoSellPct) / 100;
  const gross = possibleCycles * avgYield * price * sellPct;
  const seedCost = Math.max(0, possibleCycles - f.plots.length) * crop.seedPrice;
  return Math.floor(gross - seedCost);
}

function recentFarmActions(player, limit = 4) {
  const s = ensurePassiveState(player);
  return s.events.filter((e) => e.area === "farm" || e.area === "manager").slice(0, 20).map((e) => {
    const crop = cropByQuery(e.crop);
    if (e.type === "plant") return `🌱 Plantio • ${crop?.emoji || ""} ${crop?.name || e.crop}`;
    if (e.type === "manager_harvest") return `🌾 Colheita • ${e.yield || 0} un. • vendeu ${e.sold || 0} • guardou ${e.kept || 0}`;
    if (e.type === "manual_sale" || e.type === "manager_decision_sale") return `💰 Venda • ${e.qty || 0} ${crop?.name || "un."} • ${formatRayGold(e.revenue || 0)}`;
    if (e.type === "upgrade") return `⬆️ Fazenda melhorada • Nv.${e.level}`;
    if (e.type === "permission_sell") return `⚙️ Venda automática ajustada • ${e.pct}%`;
    return null;
  }).filter(Boolean).slice(0, limit);
}

function buildFarmReport(player) {
  const s = ensurePassiveState(player), f = s.farm, m = s.manager;
  if (!f.active) return "🌾 Você ainda não possui uma fazenda.";
  const stock = compactFarmStock(player);
  const next = farmNextHarvest(player);
  const focus = cropForFarm(f, f.focus) || FARM_CROPS[0];
  const session = m.currentSession;
  const projection = farmProjection(player);
  const decision = pendingDecisionText(player);
  const operation = session ? session.salesRevenue - session.inputCost : 0;
  const contractBalance = session ? operation - session.salary : 0;
  const projectedFinal = session && projection !== null ? operation + projection - session.salary : null;
  const actions = recentFarmActions(player);

  return [
    "╭━━━ 🌾 𝗥𝗘𝗟𝗔𝗧𝗢́𝗥𝗜𝗢 𝗗𝗔 𝗙𝗔𝗭𝗘𝗡𝗗𝗔",
    "┃",
    `┣› 🏷️ Nível ${f.level}/${FARM_CONFIG.maxLevel} • ${f.plots.length}/${farmPlotCapacity(f)} canteiros`,
    `┣› 📦 Armazém ${stock.usage.total}/${stock.capacity} • ${Math.floor(stock.usage.total / Math.max(1, stock.capacity) * 100)}% ocupado`,
    `┣› 🌱 Foco: ${focus.emoji} ${focus.name}`,
    `┣› ⏳ Próxima: ${next ? (next.ready ? "🟢 pronta" : formatDuration(next.ms)) : "sem plantio"}`,
    `┣› 👩‍💼 Rayssa: ${managerIsActive(player) ? `🟢 ${remainingManager(player)}` : "⚪ sem contrato"}`,
    "┃",
    "┣━━━ 📦 𝗘𝗦𝗧𝗢𝗤𝗨𝗘",
    `┣› ${formatStockLines(stock.seeds, "Sementes").replace(/^• /, "")}`,
    `┣› ${formatStockLines(stock.produce, "Produção").replace(/^• /, "")}`,
    ...(session ? [
      "┃",
      "┣━━━ 💰 𝗖𝗢𝗡𝗧𝗥𝗔𝗧𝗢",
      `┣› Receita realizada: +${formatRayGold(session.salesRevenue)}`,
      `┣› Insumos usados: -${formatRayGold(session.inputCost)}`,
      `┣› Resultado operacional: ${operation >= 0 ? "+" : "-"}${formatRayGold(Math.abs(operation))}`,
      `┣› Serviço Rayssa: ${formatRayGold(session.salary)} • já pago`,
      `┣› Saldo do contrato: ${contractBalance >= 0 ? "+" : "-"}${formatRayGold(Math.abs(contractBalance))}`,
      `┣› Colhido ${session.harvestedUnits} • vendido ${session.soldUnits} • guardado ${session.keptUnits}`,
      ...(projectedFinal !== null ? [`┣› 🔮 Projeção líquida final: ~${projectedFinal >= 0 ? "+" : "-"}${formatRayGold(Math.abs(projectedFinal))}`] : []),
    ] : []),
    ...(actions.length ? ["┃", "┣━━━ 🧾 𝗨́𝗟𝗧𝗜𝗠𝗔𝗦 𝗔𝗖̧𝗢̃𝗘𝗦", ...actions.map((x) => `┣› ${x}`)] : []),
    ...(decision ? ["┃", "┣━━━ ⚠️ 𝗗𝗘𝗖𝗜𝗦𝗔̃𝗢", ...decision.split("\n").map((x) => `┣› ${x}`)] : []),
    "╰━━━",
  ].join("\n");
}

function buildCompanyReport(player) {
  const s = ensurePassiveState(player), c = s.company, def = companyDef(c), d = eventsSummary(player, "company");
  if (!c.active || !def) return "🏢 Você ainda não possui uma empresa.";
  return [
    `╭━━━ ${def.emoji} 𝗥𝗘𝗟𝗔𝗧𝗢́𝗥𝗜𝗢 • ${def.name.toUpperCase()}`,
    "┃",
    `┣› Nível: ${c.level}/${COMPANY_CONFIG.maxLevel}`,
    `┣› Caixa: ${formatRayGold(c.pending)}`,
    `┣› Estimativa/dia: ~${formatRayGold(companyEstimatedDay(player))}`,
    `┣› Lucro operacional 24h: ${formatRayGold(d.net)}`,
    "╰━━━",
  ].join("\n");
}

function buildInvestmentReport(player) {
  const list = ensureInvestmentState(player).filter((i) => !i.claimed);
  const ready = list.filter((i) => Date.now() >= Number(i.maturesAt || 0)).length;
  return [
    "╭━━━ 📈 𝗥𝗘𝗟𝗔𝗧𝗢́𝗥𝗜𝗢 𝗗𝗢𝗦 𝗜𝗡𝗩𝗘𝗦𝗧𝗜𝗠𝗘𝗡𝗧𝗢𝗦",
    "┃",
    `┣› Aplicações ativas: ${list.length}`,
    `┣› Capital aplicado: ${formatRayGold(investedPrincipal(player))}`,
    `┣› Prontas para resgate: ${ready}`,
    `┣› Banco: ${formatRayGold(player.economy?.bank || 0)}`,
    "╰━━━",
  ].join("\n");
}

function buildGeneralReport(player) {
  const s = ensurePassiveState(player), f = s.farm, c = s.company, def = companyDef(c), m = s.manager;
  const stock = f.active ? compactFarmStock(player) : null;
  const now = Date.now();
  const contracts = m.contracts || {};
  const status = (key) => contracts[key]?.active && Number(contracts[key]?.expiresAt || 0) > now ? "🟢" : "⚪";
  return [
    "╭━━━ 🏙️ 𝗥𝗔𝗬 𝗖𝗜𝗧𝗬 • 𝗥𝗘𝗦𝗨𝗠𝗢",
    "┃",
    `┣› 🌾 Fazenda: ${f.active ? `Nv.${f.level} • ${stock.usage.total}/${stock.capacity}` : "não possui"}`,
    `┣› 🏢 Empresa: ${c.active && def ? `${def.name} Nv.${c.level} • ${formatRayGold(c.pending)}` : "não possui"}`,
    `┣› 📈 Investido: ${formatRayGold(investedPrincipal(player))}`,
    `┣› 🏦 Banco: ${formatRayGold(player.economy?.bank || 0)}`,
    "┃",
    `┣› 👩‍💼 Contratos: ${status("properties")} patrimônio • ${status("finance")} financeiro • ${status("investments")} investimentos`,
    m.pendingDecision ? "┣› ⚠️ Há uma decisão aguardando você" : null,
    "╰━━━",
  ].filter(Boolean).join("\n");
}

function buildReport(player, area = "geral") {
  const a = String(area || "geral").toLowerCase();
  if (a.startsWith("faz")) return buildFarmReport(player);
  if (a.startsWith("emp")) return buildCompanyReport(player);
  if (a.startsWith("inv")) return buildInvestmentReport(player);
  return buildGeneralReport(player);
}

function passivePatrimony(player) {
  const s = ensurePassiveState(player), f = s.farm, c = s.company, def = companyDef(c);
  let value = 0;
  if (f.active) {
    value += FARM_CONFIG.buyPrice;
    for (let lvl = 1; lvl < f.level; lvl++) value += FARM_CONFIG.upgrades[lvl] || 0;
    for (const crop of FARM_CROPS) {
      value += n(f.warehouse.seeds[crop.key]) * crop.seedPrice;
      value += n(f.warehouse.produce[crop.key]) * crop.baseSellPrice;
    }
    value += n(f.pending);
  }
  if (c.active && def) {
    value += def.price;
    const tmp = { ...c, level: 1 };
    for (let lvl = 1; lvl < c.level; lvl++) { tmp.level = lvl; value += companyUpgradeCost(tmp); }
    value += n(c.pending);
  }
  value += investedPrincipal(player);
  return Math.floor(value);
}

export {
  ensurePassiveState, processPassiveProgress,
  buyFarm, collectFarm, upgradeFarm,
  stockFarmSeeds, manualPlantFarm, harvestFarm, sellFarmProduce,
  setFarmFocus, setManagerAutoSell, resolveManagerDecision,
  compactFarmStock, farmMarketSnapshot, farmNextHarvest, pendingDecisionText, consumeManagerDecisionAlert,
  cropMarketPrice, cropForFarm,
  openCompany, collectCompany, upgradeCompany,
  hireManager, activateFarmManagerSession, setManagerProfile, setManagerScope, setManagerReinvest,
  managerIsActive, managerCanManage, managerProfile, remainingManager,
  farmEstimatedDay, companyEstimatedDay, companyDef,
  buildReport, passivePatrimony,
  FARM_CONFIG, FARM_CROPS, COMPANY_CONFIG, COMPANY_TYPES, MANAGER_PLANS, MANAGER_PROFILES,
  farmWarehouseCapacity, farmPlotCapacity, farmUpgradeCost, companyUpgradeCost,
};
