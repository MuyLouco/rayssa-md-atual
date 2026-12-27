// ════════════════════════════════════════════════════════
//   RPG — services/activityService.js
//   Engine genérico usado por !minerar, !pescar, !lenhar e !explorar.
//   Centraliza cooldown, limite diário, ferramenta, sorteio, Gold e desgaste.
// ════════════════════════════════════════════════════════

import { activitiesConfig } from "../config/activities.config.js";
import { randInt, weightedPick, clampInt } from "../utils/random.js";
import { getActivityState, touchPlayer } from "./playerService.js";
import { addGold, removeGold } from "./financeService.js";
import { getToolBonus, applyDurabilityLoss, getToolName, getToolRank } from "./toolService.js";
import { pickResource, addResource, incrementCollection, maybeAddResidue, rollRareEvent } from "./resourceService.js";
import { logEvent } from "./logService.js";
import { saveData } from "./persistenceService.js";
import { updateMissionProgress } from "./missionService.js";
import { drainFatigue, fatigueBlocked } from "./rayCityFatigueService.js";
import { getActivityCooldown } from "./rayCitySettingsService.js";
import { addXp, rewardsBetween } from "./xpService.js";
import { evaluateAchievements } from "./achievementService.js";

/** Ajusta silenciosamente as chances conforme o equipamento.
 * Equipamento melhor desloca um pouco de comum/perda para eventos positivos.
 */
function buildWeights(rarityTable, rareChanceBonus, riskReduction = 0) {
  const weights = {};
  for (const [key, def] of Object.entries(rarityTable)) weights[key] = Number(def.weight || 0);
  const positive = ["good", "rare", "legendary"].filter((k) => k in weights);
  const takeCommon = Math.min(Number(rareChanceBonus || 0), Math.max(0, (weights.common || 0) - 1));
  if (takeCommon > 0 && positive.length) {
    weights.common -= takeCommon;
    // maior parte vai para good/rare; lendário recebe só uma fração.
    const shares = { good: 0.48, rare: 0.42, legendary: 0.10 };
    for (const k of positive) weights[k] += takeCommon * (shares[k] || (1 / positive.length));
  }
  if ("loss" in weights && riskReduction > 0) {
    const cut = Math.min(Number(riskReduction), Math.max(0, weights.loss - 1));
    weights.loss -= cut;
    if ("common" in weights) weights.common += cut * 0.35;
    if ("good" in weights) weights.good += cut * 0.45;
    if ("rare" in weights) weights.rare += cut * 0.20;
  }
  return weights;
}

/** Verifica se a atividade pode ser usada agora (cooldown, limite diário, ferramenta). */
function checkAvailability(player, activityKey) {
  const cfg = activitiesConfig[activityKey];
  const state = getActivityState(player, activityKey);
  const now = Date.now();

  if (state.lastUsedAt) {
    const elapsedMin = (now - state.lastUsedAt) / 60000;
    const cooldownMinutes = getActivityCooldown(activityKey, cfg.cooldownMinutes);
    if (elapsedMin < cooldownMinutes) {
      return { ok: false, reason: "cooldown", remainingMinutes: cooldownMinutes - elapsedMin };
    }
  }
  if (state.todayCount >= cfg.dailyLimit) {
    return { ok: false, reason: "dailyLimit", dailyLimit: cfg.dailyLimit };
  }
  if (cfg.requiresTool) {
    const bonus = getToolBonus(player, cfg.toolType);
    if (bonus.broken) return { ok: false, reason: "brokenTool", toolType: cfg.toolType };
    if (!bonus.hasTool) return { ok: false, reason: "noTool", toolType: cfg.toolType };
  }
  const conditionBlock = fatigueBlocked(player, activityKey);
  if (conditionBlock.blocked) {
    return { ok: false, reason: "fatigue", conditionReason: conditionBlock.reason };
  }
  return { ok: true };
}

/** Executa a atividade e aplica todos os efeitos. Assume checkAvailability() === ok. */
async function run(player, activityKey, { groupId } = {}) {
  const cfg = activitiesConfig[activityKey];
  const isResourceActivity = ["mining","fishing","woodcutting"].includes(activityKey);
  const state = getActivityState(player, activityKey);
  const toolBonus = cfg.requiresTool
    ? getToolBonus(player, cfg.toolType)
    : { goldBonusPct: 0, rareChanceBonus: 0, hasTool: false };

  let goldMin = cfg.goldMin, goldMax = cfg.goldMax, xpMin = cfg.xpMin, xpMax = cfg.xpMax;
  let rarityKey = null, category = "normal";

  if (cfg.rarity) {
    const weights = buildWeights(cfg.rarity, toolBonus.rareChanceBonus || 0, toolBonus.riskReduction || 0);
    rarityKey = weightedPick(weights);
    const r = cfg.rarity[rarityKey];
    goldMin = r.goldMin; goldMax = r.goldMax; xpMin = r.xpMin; xpMax = r.xpMax;
    category = rarityKey;
  } else {
    category = weightedPick(cfg.chances);
  }

  let resource=null, blockedResource=false, resourceStored=false, firstDiscovery=false;
  if(cfg.requiresTool && ["mining","fishing","woodcutting"].includes(activityKey) && category!=="loss"){
    resource=pickResource(activityKey,category);
    const equippedRank=toolBonus.tool?getToolRank(toolBonus.tool,cfg.toolType):0;
    if(resource && equippedRank < Number(resource.requiredRank||1)){
      blockedResource=true;
    }
  }

  const rareEvent=!blockedResource && category!=="loss" ? rollRareEvent(activityKey) : null;

  const lossRanges = {
    fishing: [80, 550],
    mining: [180, 900],
    woodcutting: [100, 600],
    work: [80, 350],
    explore: [120, 900],
  };

  let gold = 0;
  if (!isResourceActivity) {
    gold = randInt(goldMin, goldMax);
    if (category === "loss") {
      const [lossMin, lossMax] = lossRanges[activityKey] || [100, 500];
      const loss = randInt(lossMin, lossMax);
      const removed = await removeGold(null, player, loss, { reason: `${activityKey}_perda`, category: "activity", groupId, save: false, allowPartial: true });
      gold = -Math.abs(removed.applied || 0);
    } else {
      if (toolBonus.goldBonusPct) gold = Math.floor(gold * (1 + toolBonus.goldBonusPct / 100));
      gold = clampInt(gold, cfg.allowZeroGold ? 0 : 1, 2_500_000);
      if(gold>0 && rareEvent?.goldMult) gold=Math.max(1,Math.floor(gold*rareEvent.goldMult));
    }
  }
  // Mineração, pesca e lenha agora pagam através do recurso realmente
  // coletado: #venderrecursos / #pedidoscity. Nunca existe Gold duplicado aqui.
  if (isResourceActivity) gold = 0;

  const xpBase = {
    work: [7, 13], mining: [8, 16], fishing: [7, 15], woodcutting: [7, 15], explore: [8, 17]
  }[activityKey] || [6, 12];
  const xpBonus = category === "legendary" ? 12 : category === "rare" ? 6 : category === "good" ? 3 : category === "loss" ? -2 : 0;
  const xp = blockedResource ? randInt(3,6) : randInt(Math.max(2, xpBase[0] + xpBonus), Math.max(3, xpBase[1] + xpBonus));
  const xpResult = addXp(player, xp);
  let levelRewardGold = 0;
  if (xpResult.leveledUp) {
    levelRewardGold = rewardsBetween(xpResult.oldLevel, xpResult.newLevel).reduce((s,r)=>s+r.gold,0);
    if (levelRewardGold > 0) {
      await addGold(null, player, levelRewardGold, { reason:"recompensa_nivel", category:"progression", groupId, save:false });
    }
  }

  state.todayCount += 1;
  state.lastUsedAt = Date.now();
  state.totalUses += 1;
  if(!isResourceActivity) state.totalGold += Math.max(0, gold);
  state.totalXp += xp;
  if (gold > state.bestGold) state.bestGold = gold;
  if (state.worstGold === 0 || gold < state.worstGold) state.worstGold = gold;

  if (!isResourceActivity && gold > 0) {
    await addGold(null, player, gold, { reason: activityKey, category: "activity", groupId, save: false });
    updateMissionProgress(player, "gold_earned", gold);
  }
  if(resource && !blockedResource){
    const stored=addResource(player,resource.key,1);
    resourceStored=Boolean(stored.ok);
    // A coleção representa recursos realmente obtidos. Se a mochila estiver cheia,
    // a descoberta não é registrada como se o item tivesse sido coletado.
    if(resourceStored) firstDiscovery=incrementCollection(player,resource.key);
  }

  let residue=null;
  if(!blockedResource && ["mining","fishing","woodcutting"].includes(activityKey)){
    residue=maybeAddResidue(player,activityKey);
  }

  updateMissionProgress(player, "activity", 1);
  updateMissionProgress(player, activityKey, 1);

  let toolBroke = false;
  if (cfg.requiresTool && cfg.durabilityLossEnabled && toolBonus.tool) {
    toolBroke = applyDurabilityLoss(toolBonus.tool, category, rareEvent?.wearMult||1);
    if (toolBroke) player.stats.toolsBroken += 1;
  }
  drainFatigue(player, activityKey);

  touchPlayer(player);
  logEvent({ groupId, playerId: player.id, kind: "activity", data: { activity: activityKey, gold, xp, rarity: rarityKey, category } });
  const newAchievements=await evaluateAchievements(player,{save:false});
  await saveData({ critical: true });

  return {
    gold,
    xp,
    rarityKey,
    category,
    leveledUp: xpResult.leveledUp,
    levelsGained: xpResult.levelsGained,
    newLevel: xpResult.newLevel,
    levelRewardGold,
    toolBroke,
    toolType: cfg.toolType,
    toolName: cfg.requiresTool && toolBonus.tool ? getToolName(toolBonus.tool, cfg.toolType) : null,
    dailyCount: state.todayCount,
    dailyLimit: cfg.dailyLimit,
    resource,
    blockedResource,
    resourceStored,
    firstDiscovery,
    rareEvent,
    residue,
    newAchievements,
  };
}

export { checkAvailability, run };
