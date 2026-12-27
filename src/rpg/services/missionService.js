import { DAILY_MISSION_POOL, DAILY_MISSION_COUNT, ACHIEVEMENTS } from "../config/missions.config.js";
import { currentDayKey } from "./playerService.js";
import { addGold } from "./financeService.js";
import { addXp, rewardsBetween } from "./xpService.js";
import { saveData } from "./persistenceService.js";

function hashText(text) {
  let hash = 2166136261;
  for (const ch of String(text)) {
    hash ^= ch.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function dailySelection(player, day) {
  const pool = [...DAILY_MISSION_POOL];
  let seed = hashText(`${player.id}:${day}`);
  for (let i = pool.length - 1; i > 0; i -= 1) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, DAILY_MISSION_COUNT).map((m) => ({ id: m.id, progress: 0, claimed: false }));
}

function ensureMissionState(player) {
  player.missions ||= { day: null, daily: [], totalClaimed: 0 };
  player.achievements ||= { claimed: [] };
  const today = currentDayKey();
  if (player.missions.day !== today) {
    player.missions.day = today;
    player.missions.daily = dailySelection(player, today);
  }
  return player.missions;
}

function missionDefinition(id) {
  return DAILY_MISSION_POOL.find((m) => m.id === id) || null;
}

function updateMissionProgress(player, event, amount = 1) {
  const state = ensureMissionState(player);
  for (const task of state.daily) {
    const def = missionDefinition(task.id);
    if (!def || def.event !== event || task.claimed) continue;
    task.progress = Math.min(def.goal, (task.progress || 0) + Math.max(0, Math.floor(amount)));
  }
}

async function claimDailyMissions(player, { groupId } = {}) {
  const state = ensureMissionState(player);
  const claimed = [];
  for (const task of state.daily) {
    const def = missionDefinition(task.id);
    if (!def || task.claimed || task.progress < def.goal) continue;
    task.claimed = true;
    state.totalClaimed += 1;
    await addGold(null, player, def.rewardGold, {
      reason: `missao_${def.id}`, category: "mission", groupId, save: false,
    });
    const xpResult=addXp(player, def.rewardXp || 0);
    let levelRewardGold=0;
    if(xpResult.leveledUp){
      levelRewardGold=rewardsBetween(xpResult.oldLevel,xpResult.newLevel).reduce((s,r)=>s+r.gold,0);
      if(levelRewardGold) await addGold(null,player,levelRewardGold,{reason:"recompensa_nivel",category:"progression",groupId,save:false});
    }
    claimed.push({...def,xpResult,levelRewardGold});
  }
  if (claimed.length) await saveData({ critical: true });
  return claimed;
}

function getAchievements(player) {
  ensureMissionState(player);
  const claimed = new Set(player.achievements.claimed || []);
  return ACHIEVEMENTS.map((achievement) => ({
    ...achievement,
    unlocked: Boolean(achievement.check(player)),
    claimed: claimed.has(achievement.id),
  }));
}

async function claimAchievements(player, { groupId } = {}) {
  const available = getAchievements(player).filter((a) => a.unlocked && !a.claimed);
  for (const achievement of available) {
    player.achievements.claimed.push(achievement.id);
    await addGold(null, player, achievement.rewardGold, {
      reason: `conquista_${achievement.id}`, category: "achievement", groupId, save: false,
    });
  }
  if (available.length) await saveData({ critical: true });
  return available;
}

export { ensureMissionState, missionDefinition, updateMissionProgress, claimDailyMissions, getAchievements, claimAchievements };
