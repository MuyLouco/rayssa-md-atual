import { xpConfig } from "../config/xp.config.js";
import { clampInt } from "../utils/random.js";

function ensureProgression(player) {
  player.progression ||= {};
  const total = Number(player.progression.totalXp ?? player.progression.xp ?? 0);
  player.progression.totalXp = Number.isFinite(total) ? Math.max(0, Math.floor(total)) : 0;
  player.progression.xp = player.progression.totalXp; // compatibilidade: XP sempre acumulativo
  player.progression.level = xpConfig.levelFromTotalXp(player.progression.totalXp);
  return player.progression;
}

function addXp(player, amount) {
  const p = ensureProgression(player);
  const value = clampInt(amount, 0, 1_000_000);
  const oldLevel = p.level;
  if (value <= 0) return { xpAdded:0, leveledUp:false, levelsGained:0, oldLevel, newLevel:oldLevel };
  p.totalXp += value;
  p.xp = p.totalXp;
  p.level = xpConfig.levelFromTotalXp(p.totalXp);
  const levelsGained = Math.max(0, p.level - oldLevel);
  if (levelsGained) p.lastLevelUpAt = Date.now();
  return { xpAdded:value, leveledUp:levelsGained>0, levelsGained, oldLevel, newLevel:p.level };
}

function xpProgress(player) {
  const p = ensureProgression(player);
  const currentFloor = xpConfig.totalXpForLevel(p.level);
  const nextTotal = xpConfig.totalXpForLevel(p.level + 1);
  const within = Math.max(0, p.totalXp - currentFloor);
  const span = Math.max(1, nextTotal - currentFloor);
  return { level:p.level, totalXp:p.totalXp, currentFloor, nextTotal, within, span, percent:Math.min(100, Math.floor(within/span*100)) };
}

function levelRewardGold(level) {
  const lv=Math.max(1,Math.floor(Number(level)||1));
  return lv % 5 === 0 ? lv * 500 : lv * 120;
}
function rewardsBetween(oldLevel,newLevel) {
  const rewards=[];
  for(let lv=oldLevel+1;lv<=newLevel;lv++) rewards.push({level:lv,gold:levelRewardGold(lv),milestone:lv%5===0});
  return rewards;
}

function xpToNextLevel(player) {
  const s=xpProgress(player);
  return Math.max(0,s.nextTotal-s.totalXp);
}

export { ensureProgression, addXp, xpProgress, xpToNextLevel, levelRewardGold, rewardsBetween };
