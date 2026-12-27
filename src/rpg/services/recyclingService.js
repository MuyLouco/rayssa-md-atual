import { RAYCITY_RESIDUES } from "../config/gameplay.config.js";
import { ensureResourceState,residueRows } from "./resourceService.js";
import { addXp } from "./xpService.js";
import { saveData } from "./persistenceService.js";

function recyclePreview(player){
  const rows=residueRows(player),points=rows.reduce((s,r)=>s+r.qty*Number(r.recyclePoints||1),0);
  const xp=Math.min(80,Math.floor(points*2.2));
  const repairDiscount=points>=25?15:points>=12?8:points>=6?4:0;
  return {rows,points,xp,repairDiscount};
}
async function recycleAll(player){
  ensureResourceState(player);const p=recyclePreview(player);
  if(!p.points)return {ok:false,reason:"empty"};
  player.inventory.residues={};
  player.rayCity ||= {};player.rayCity.recycling ||= {points:0,totalLoads:0,repairDiscountPct:0};
  player.rayCity.recycling.points=Number(player.rayCity.recycling.points||0)+p.points;
  player.rayCity.recycling.totalLoads=Number(player.rayCity.recycling.totalLoads||0)+1;
  player.rayCity.recycling.repairDiscountPct=Math.max(Number(player.rayCity.recycling.repairDiscountPct||0),p.repairDiscount);
  const xpResult=p.xp>0?addXp(player,p.xp):null;
  await saveData({critical:true});
  return {ok:true,...p,xpResult};
}
export {recyclePreview,recycleAll};
