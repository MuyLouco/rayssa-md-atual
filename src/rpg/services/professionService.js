import { PROFESSIONS, professionConfig } from "../config/professions.config.js";
import { randInt, pick } from "../utils/random.js";
import { addGold, removeGold } from "./financeService.js";
import { touchPlayer, currentDayKey } from "./playerService.js";
import { saveData } from "./persistenceService.js";
import { updateMissionProgress } from "./missionService.js";
import { drainFatigue, fatigueBlocked } from "./rayCityFatigueService.js";
import { getActivityCooldown } from "./rayCitySettingsService.js";
import { addXp, rewardsBetween } from "./xpService.js";

function ensureProfessionState(player) {
  player.profession ||= {
    id: null,
    level: 1,
    xp: 0,
    totalShifts: 0,
    totalEarned: 0,
    todayCount: 0,
    lastUsedAt: null,
    lastResetDay: currentDayKey(),
  };
  const state = player.profession;
  if (state.lastResetDay !== currentDayKey()) {
    state.todayCount = 0;
    state.lastResetDay = currentDayKey();
  }
  return state;
}

function getProfession(id) {
  return PROFESSIONS[String(id || "").toLowerCase()] || null;
}

function totalGold(player) {
  return (player.economy?.wallet || 0) + (player.economy?.bank || 0);
}

function totalJobs(player) {
  return player.profession?.totalShifts || 0;
}

function professionUnlocked(player, profession) {
  if ((profession.requiredJobs || 0) > totalJobs(player)) return false;
  if ((profession.requiredGoldTotal || 0) > totalGold(player)) return false;
  return true;
}

function checkShiftAvailability(player) {
  const state = ensureProfessionState(player);
  if (!state.id || !getProfession(state.id)) return { ok: false, reason: "noProfession" };
  if (state.todayCount >= professionConfig.dailyLimit) {
    return { ok: false, reason: "dailyLimit", limit: professionConfig.dailyLimit };
  }
  if (state.lastUsedAt) {
    const elapsed = (Date.now() - state.lastUsedAt) / 60_000;
    const cooldownMinutes = getActivityCooldown("profession", professionConfig.cooldownMinutes);
    if (elapsed < cooldownMinutes) {
      return { ok: false, reason: "cooldown", remainingMinutes: cooldownMinutes - elapsed };
    }
  }
  const conditionBlock = fatigueBlocked(player, "profession");
  if (conditionBlock.blocked) return { ok: false, reason: "fatigue", conditionReason: conditionBlock.reason };
  return { ok: true };
}

async function chooseProfession(player, id, { groupId } = {}) {
  const profession = getProfession(id);
  if (!profession) return { ok: false, reason: "invalid" };
  if (!professionUnlocked(player, profession)) {
    return { ok: false, reason: "locked", requirement: profession.requirement };
  }
  const state = ensureProfessionState(player);
  if (state.id === id) return { ok: false, reason: "same" };

  const changing = Boolean(state.id);
  if (changing) {
    const payment = await removeGold(null, player, professionConfig.changeCost, {
      reason: "troca_profissao", category: "profession", groupId, save: false,
    });
    if (!payment.ok) return { ok: false, reason: "gold", cost: professionConfig.changeCost };
  }

  Object.assign(state, {
    id,
    todayCount: 0,
    lastUsedAt: null,
    lastResetDay: currentDayKey(),
  });
  touchPlayer(player);
  await saveData({ critical: true });
  return { ok: true, profession, charged: changing ? professionConfig.changeCost : 0 };
}

async function runShift(player, { groupId } = {}) {
  const availability = checkShiftAvailability(player);
  if (!availability.ok) return availability;
  const state = ensureProfessionState(player);
  const profession = getProfession(state.id);
  const gold = randInt(profession.goldMin, profession.goldMax);

  state.todayCount += 1;
  state.lastUsedAt = Date.now();
  state.totalShifts += 1;
  state.totalEarned += gold;

  await addGold(null, player, gold, { reason: `profissao_${state.id}`, category: "profession", groupId, save: false });
  updateMissionProgress(player, "profession", 1);
  updateMissionProgress(player, "activity", 1);
  updateMissionProgress(player, "gold_earned", gold);
  drainFatigue(player, "profession");
  const xpResult=addXp(player,randInt(7,13));
  let levelRewardGold=0;
  if(xpResult.leveledUp){
    levelRewardGold=rewardsBetween(xpResult.oldLevel,xpResult.newLevel).reduce((s,r)=>s+r.gold,0);
    if(levelRewardGold) await addGold(null,player,levelRewardGold,{reason:"recompensa_nivel",category:"progression",groupId,save:false});
  }
  touchPlayer(player);
  await saveData({ critical: true });

  return {
    ok: true, profession, gold, xpResult, levelRewardGold,
    dailyCount: state.todayCount, dailyLimit: professionConfig.dailyLimit,
    phrase: pick(profession.phrases),
  };
}

export { ensureProfessionState, getProfession, chooseProfession, checkShiftAvailability, runShift, professionUnlocked };
