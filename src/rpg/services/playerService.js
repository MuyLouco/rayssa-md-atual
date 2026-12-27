// ════════════════════════════════════════════════════════
//   RPG — services/playerService.js
//   F2.010 §7-18: estrutura completa do jogador, criação automática
//   (sem registro manual, sem CPF, sem RayCity).
// ════════════════════════════════════════════════════════

import { saveData } from "./persistenceService.js";
import { getOrCreateGroup } from "./groupService.js";
import { activitiesConfig } from "../config/activities.config.js";
import { xpConfig } from "../config/xp.config.js";

function defaultActivityState() {
  return {
    todayCount: 0,
    lastUsedAt: null,
    totalUses: 0,
    bestGold: 0,
    worstGold: 0,
    totalGold: 0,
    totalXp: 0,
    lastResetDay: currentDayKey(),
  };
}

function currentDayKey(date = new Date()) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(date);
  const get = (t) => parts.find((p) => p.type === t)?.value;
  return `${get("year")}-${get("month")}-${get("day")}`;
}

function defaultPlayer(id, name) {
  const now = Date.now();
  return {
    id,
    name: name || id,
    economy: {
      wallet: 0,
      bank: 0,
      totalEarned: 0,
      totalSpent: 0,
      totalStolen: 0,
      totalLost: 0,
      netProfit: 0,
      history: [],
    },
    progression: {
      level: 1,
      xp: 0,
      totalXp: 0,
      lastLevelUpAt: null,
    },
    activities: {
      work: defaultActivityState(),
      mining: defaultActivityState(),
      fishing: defaultActivityState(),
      woodcutting: defaultActivityState(),
      robbery: defaultActivityState(),
    },
    tools: {
      pickaxe: [],
      fishingRod: [],
      axe: [],
      equipped: { pickaxe: null, fishingRod: null, axe: null },
    },
    inventory: {
      resources: {},
      residues: {},
      weapons: [],
      protections: [],
      equippedCrime: { weapon: null, defense: null },
    },
    crime: {
      status: "Limpa",
      occurrences: 0,
      robberiesAttempted: 0,
      robberiesSuccess: 0,
      robberiesFailed: 0,
      totalStolen: 0,
      totalLostInCrime: 0,
      recognizedCount: 0,
    },
    stats: {
      toolsBroken: 0,
      upgrades: 0,
      repairs: 0,
      maintenance: 0,
      restorations: 0,
      shopPurchases: 0,
      bestRobbery: 0,
      victimsRobbed: 0,
    },
    profession: {
      id: null,
      level: 1,
      xp: 0,
      totalShifts: 0,
      totalEarned: 0,
      todayCount: 0,
      lastUsedAt: null,
      lastResetDay: currentDayKey(),
    },
    missions: { day: null, daily: [], totalClaimed: 0 },
    investments: [],
    rayCity: {
      collection: {},
      achievements: {},
      titles: [],
      activeTitle: null,
      property: { key: null, purchasedAt: null },
      storage: { items: {}, resources: {}, tools: [] },
      orders: null,
      tips: { enabled:true, actionCount:0, lastTipAt:0, lastTipAction:0, seen:{}, cycles:{hunger:0,energy:0} },
      recycling: { points:0,totalLoads:0,repairDiscountPct:0 },
      passive: {
        version: 2,
        farm: {
          active:false, level:0, purchasedAt:null, lastSyncAt:now,
          pending:0, treasury:0, totalGross:0, totalCosts:0, totalProfit:0,
          totalCollected:0, cycles:0, autoUpgrades:0,
          systemVersion:2, focus:"milho",
          warehouse:{ seeds:{}, produce:{} }, plots:[], nextPlotId:1,
          totalSeedSpent:0,totalSalesRevenue:0,totalSoldUnits:0,totalHarvestUnits:0,totalManualSales:0,
          blockedReason:null,migratedAt:null
        },
        company: { active:false,type:null,level:0,openedAt:null,lastSyncAt:now,pending:0,treasury:0,totalGross:0,totalCosts:0,totalProfit:0,totalCollected:0,cycles:0,autoUpgrades:0 },
        manager: {
          active:false,hiredAt:null,expiresAt:null,planHours:0,profile:"operacional",
          scopes:{farm:true,company:false,investments:false},
          settings:{autoSellPct:70,farmReinvestPct:0,companyReinvestPct:0},
          totalPaid:0,totalPayout:0,totalReinvested:0,totalInvestmentProfit:0,actions:0,lastActionAt:null,
          currentSession:null,history:[],pendingDecision:null,pauseFarmUntil:0,lastMarketPromptAt:0
        },
        events: [],
      },
    },
    metadata: { createdAt: now, updatedAt: now, lastInteractionAt: now, version: 1, banned: false, bannedReason: null, frozen: false, frozenReason: null, xpMigrationV1: true },
  };
}


function mergeMissing(target, defaults) {
  for (const [key, value] of Object.entries(defaults)) {
    if (target[key] === undefined || target[key] === null) {
      target[key] = structuredClone(value);
    } else if (value && typeof value === "object" && !Array.isArray(value) && typeof target[key] === "object" && !Array.isArray(target[key])) {
      mergeMissing(target[key], value);
    }
  }
  return target;
}

function ensurePlayerShape(player, id, name) {
  // Migração única dos jogadores que já existiam antes do XP novo.
  if (player && !player.metadata?.xpMigrationV1) {
    player.progression ||= { level: 1, xp: 0, totalXp: 0, lastLevelUpAt: null };
    const productive = ["work","mining","fishing","woodcutting","explore"]
      .reduce((sum,key)=>sum+Number(player.activities?.[key]?.totalUses||0),0);
    const shifts = Number(player.profession?.totalShifts||0);
    const missions = Number(player.missions?.totalClaimed||0);
    const earned = Math.min(500_000, Number(player.economy?.totalEarned||0));
    const scoreXp = Math.floor(productive*14 + shifts*18 + missions*45 + earned/700);
    const capXp = xpConfig.totalXpForLevel(xpConfig.migrationMaxLevel);
    player.progression.totalXp = Math.max(Number(player.progression.totalXp||0), Math.min(capXp, scoreXp));
    player.progression.xp = player.progression.totalXp;
    player.progression.level = xpConfig.levelFromTotalXp(player.progression.totalXp);
    player.metadata ||= {};
    player.metadata.xpMigrationV1 = true;
    player.metadata.xpMigratedAt = Date.now();
  }
  const defaults = defaultPlayer(id || player?.id, name || player?.name);
  mergeMissing(player, defaults);
  player.id ||= id;
  if (name) player.name = name;
  return player;
}

/**
 * Garante que o jogador existe no grupo (criação automática — F2.010 §19,
 * "criar jogador automaticamente quando RPG ativo"). NÃO cria se o RPG
 * estiver desativado — quem chama deve validar isso antes (validators).
 */
async function getOrCreatePlayer(groupId, userId, displayName) {
  const group = await getOrCreateGroup(groupId);
  if (!group.players[userId]) {
    group.players[userId] = defaultPlayer(userId, displayName);
    await saveData({ critical: true });
  }
  const hadMigration = Boolean(group.players[userId].metadata?.xpMigrationV1);
  ensurePlayerShape(group.players[userId], userId, displayName);
  group.players[userId].metadata.lastInteractionAt = Date.now();
  if (!hadMigration && group.players[userId].metadata?.xpMigrationV1) {
    await saveData({ critical: true });
  }
  return group.players[userId];
}

async function getPlayer(groupId, userId) {
  const group = await getOrCreateGroup(groupId);
  return group.players[userId] || null;
}

/**
 * Reinicia contadores diários da atividade se o dia mudou (F2.010 §12 / F2.003 §59).
 * Chamado antes de qualquer verificação de limite diário.
 */
function resetDailyIfNeeded(activityState) {
  const today = currentDayKey();
  if (activityState.lastResetDay !== today) {
    activityState.todayCount = 0;
    activityState.lastResetDay = today;
  }
  return activityState;
}

function getActivityState(player, activityKey) {
  player.activities[activityKey] ||= defaultActivityState();
  return resetDailyIfNeeded(player.activities[activityKey]);
}

function touchPlayer(player) {
  player.metadata.updatedAt = Date.now();
}

export {
  defaultPlayer,
  getOrCreatePlayer,
  getPlayer,
  getActivityState,
  resetDailyIfNeeded,
  touchPlayer,
  currentDayKey,
  ensurePlayerShape,
};
