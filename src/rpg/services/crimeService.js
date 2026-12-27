import { crimeConfig } from "../config/crime.config.js";
import { chance, clampInt, randInt, weightedPick } from "../utils/random.js";
import { getActivityState, touchPlayer } from "./playerService.js";
import { transferGold, removeGold } from "./financeService.js";
import { saveData } from "./persistenceService.js";
import { updateMissionProgress } from "./missionService.js";
import { effectiveRank, applyCrimeGearWear } from "./crimeGearService.js";
import { addXp, rewardsBetween } from "./xpService.js";
import { activityBlocked, drainFatigue } from "./rayCityFatigueService.js";

function levelOf(p){ return Math.max(1,Number(p.progression?.level||1)); }
function tempProtected(p){ return Number(p.crime?.tempProtectionUntil||0)>Date.now(); }

function getBeginnerProtection(player){
  const level=levelOf(player);
  return { protected:level<=crimeConfig.beginnerMaxLevel, level };
}

function checkAvailability(robber,victim){
  const now=Date.now(), rl=levelOf(robber), vl=levelOf(victim);
  if(robber.id===victim.id)return {ok:false,reason:"selfTarget"};
  const condition=activityBlocked(robber,"robbery");
  if(condition.blocked)return {ok:false,reason:"condition",conditionReason:condition.reason,until:condition.until};
  if(rl<=crimeConfig.beginnerMaxLevel)return {ok:false,reason:"robberBeginner",level:rl};
  if(vl<=crimeConfig.beginnerMaxLevel)return {ok:false,reason:"beginnerProtected",level:vl};
  if(tempProtected(robber))return {ok:false,reason:"robberTempProtected",until:robber.crime.tempProtectionUntil};
  if(tempProtected(victim))return {ok:false,reason:"victimTempProtected",until:victim.crime.tempProtectionUntil};
  const shield=Number(victim.crime?.robberyShieldUntil||0);
  if(shield>now)return {ok:false,reason:"victimShield",until:shield};
  const state=getActivityState(robber,"robbery");
  if(state.lastUsedAt){
    const elapsed=(now-state.lastUsedAt)/60000;
    if(elapsed<crimeConfig.robbery.cooldownMinutes)return {ok:false,reason:"cooldown",remainingMinutes:crimeConfig.robbery.cooldownMinutes-elapsed};
  }
  if(victim.economy.wallet<=0)return {ok:false,reason:"victimEmpty"};
  return {ok:true};
}

function amountFactorByLevel(robber,victim){
  const gap=Math.abs(levelOf(robber)-levelOf(victim));
  return Math.max(.35,1-Math.min(.65,gap*.04));
}
function robberyCap(robber,victim){
  const lower=Math.min(levelOf(robber),levelOf(victim));
  return 2500 + lower*1600;
}

async function attemptRobbery(robber,victim,{groupId}={}){
  const state=getActivityState(robber,"robbery");
  const weapon=effectiveRank(robber,"weapon");
  const defense=effectiveRank(victim,"defense");
  const levelDelta=Math.max(-8,Math.min(8,(levelOf(robber)-levelOf(victim))*.8));
  let successChance=50+(weapon.rank-defense.rank)*8+levelDelta+randInt(-4,4);
  successChance=clampInt(successChance,crimeConfig.robbery.minChance,crimeConfig.robbery.maxChance);

  state.todayCount+=1; state.lastUsedAt=Date.now(); state.totalUses+=1;
  robber.crime.robberiesAttempted=(robber.crime.robberiesAttempted||0)+1;

  const success=chance(successChance);
  const result={success,successChance,weapon:defense?weapon:null,defense};

  if(success){
    const pct=randInt(crimeConfig.robbery.stealPercent.min,crimeConfig.robbery.stealPercent.max);
    const gapFactor=amountFactorByLevel(robber,victim);
    // Defesa reduz um pouco o prejuízo mesmo quando o roubo passa.
    const defenseReduction=Math.min(.35, defense.rank*.045);
    let amount=Math.floor(victim.economy.wallet*(pct/100)*gapFactor*(1-defenseReduction));
    amount=Math.max(1,Math.min(amount,victim.economy.wallet,robberyCap(robber,victim)));
    await transferGold(null,victim,robber,amount,{reason:"roubo",groupId});
    robber.crime.robberiesSuccess=(robber.crime.robberiesSuccess||0)+1;
    robber.crime.totalStolen=(robber.crime.totalStolen||0)+amount;
    robber.stats.victimsRobbed=(robber.stats.victimsRobbed||0)+1;
    robber.stats.bestRobbery=Math.max(robber.stats.bestRobbery||0,amount);
    victim.crime.robberyShieldUntil=Date.now()+crimeConfig.robbery.victimSuccessShieldMinutes*60000;

    const wWear=weapon.owned?applyCrimeGearWear(weapon.owned, defense.rank>0?1.15:.75):null;
    const dWear=defense.owned?applyCrimeGearWear(defense.owned, weapon.rank>0?1.05:.75):null;
    const xpResult=addXp(robber,randInt(10,22));
    let levelRewardGold=0;
    if(xpResult.leveledUp){
      levelRewardGold=rewardsBetween(xpResult.oldLevel,xpResult.newLevel).reduce((s,r)=>s+r.gold,0);
      if(levelRewardGold) await (await import("./financeService.js")).addGold(null,robber,levelRewardGold,{reason:"recompensa_nivel",category:"progression",groupId,save:false});
    }
    Object.assign(result,{amount,outcome:"success",weaponWear:wWear,defenseWear:dWear,xpResult,levelRewardGold});
  } else {
    victim.crime.robberyShieldUntil=Date.now()+crimeConfig.robbery.victimAttemptShieldMinutes*60000;
    const fail=weightedPick({escape:38,reaction:25,police:22,clash:12,bad:3});
    let lossAmount=0;
    if(fail==="reaction"||fail==="police"||fail==="bad"){
      const basePct=fail==="bad"?randInt(5,10):randInt(1,5);
      const levelScale=Math.max(100,levelOf(robber)*90);
      lossAmount=Math.min(robber.economy.wallet,Math.max(0,Math.min(Math.floor(robber.economy.wallet*basePct/100),levelScale)));
      if(lossAmount>0)await removeGold(null,robber,lossAmount,{reason:"roubo_falho",category:"crime",groupId,save:false});
    }
    const severity=fail==="clash"?1.8:fail==="bad"?2.2:fail==="reaction"?1.25:.8;
    const wWear=weapon.owned?applyCrimeGearWear(weapon.owned,severity):null;
    const dWear=(defense.owned && ["reaction","clash","bad"].includes(fail))?applyCrimeGearWear(defense.owned,severity*.85):null;
    robber.crime.robberiesFailed=(robber.crime.robberiesFailed||0)+1;
    const xpResult=addXp(robber,randInt(3,8));
    let levelRewardGold=0;
    if(xpResult.leveledUp){
      levelRewardGold=rewardsBetween(xpResult.oldLevel,xpResult.newLevel).reduce((s,r)=>s+r.gold,0);
      if(levelRewardGold) await (await import("./financeService.js")).addGold(null,robber,levelRewardGold,{reason:"recompensa_nivel",category:"progression",groupId,save:false});
    }
    Object.assign(result,{outcome:fail,lossAmount,weaponWear:wWear,defenseWear:dWear,xpResult,levelRewardGold});
  }
  drainFatigue(robber,"robbery");
  touchPlayer(robber);touchPlayer(victim);
  updateMissionProgress(robber,"activity",1);updateMissionProgress(robber,"robbery",1);
  await saveData({critical:true});
  return result;
}

export { checkAvailability, attemptRobbery, getBeginnerProtection };
