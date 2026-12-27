import { ACHIEVEMENTS } from "../config/gameplay.config.js";
import { saveData } from "./persistenceService.js";

function ensureAchievementState(player){
  player.rayCity ||= {};
  player.rayCity.achievements ||= {};
  player.rayCity.titles ||= [];
  player.rayCity.activeTitle ||= null;
  return player.rayCity;
}
async function evaluateAchievements(player,{save=true}={}){
  const s=ensureAchievementState(player),unlocked=[];
  for(const a of ACHIEVEMENTS){
    if(s.achievements[a.key])continue;
    let ok=false;try{ok=Boolean(a.test(player));}catch{}
    if(ok){
      s.achievements[a.key]={unlockedAt:Date.now()};
      if(a.title&&!s.titles.includes(a.title))s.titles.push(a.title);
      unlocked.push(a);
    }
  }
  if(unlocked.length&&save)await saveData({critical:true});
  return unlocked;
}
function achievementRows(player){
  const s=ensureAchievementState(player);
  return ACHIEVEMENTS.map(a=>({...a,unlocked:Boolean(s.achievements[a.key])}));
}
async function setTitle(player,indexOrName){
  const s=ensureAchievementState(player),raw=String(indexOrName||"").trim();
  let title=null;
  if(/^\d+$/.test(raw))title=s.titles[Number(raw)-1]||null;
  else title=s.titles.find(t=>t.toLowerCase()===raw.toLowerCase())||null;
  if(!title)return false;
  s.activeTitle=title;await saveData({critical:true});return title;
}
export {ensureAchievementState,evaluateAchievements,achievementRows,setTitle};