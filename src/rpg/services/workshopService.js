// RAY CITY — Oficina unificada: ferramentas, armas e proteções.

import { TOOL_UPGRADE_PCTS, REPAIR_MAX_PCT, REPAIR_UPGRADE_SURCHARGE_PER_LEVEL } from "../config/tools.config.js";
import { getToolById, repairEquippedReference, SLOT_BY_TYPE, getToolItem, getConditionPct, legacyUpgradeLevel, getToolName, registerRepair, applyMaintenance, restoreMaxCondition, qualityDef } from "./toolService.js";
import { addGold, removeGold } from "./financeService.js";
import { saveData } from "./persistenceService.js";
import { getToolPrice } from "./rayCitySettingsService.js";
import {
  getCrimeGearById, nextCrimeUpgradeCost, gearRepairCost, gearResaleValue,
  upgradeCrimeGear, repairCrimeGear, sellCrimeGear, itemDef
} from "./crimeGearService.js";

const CONFIRM_TTL_MS = 2 * 60 * 1000;
const isCrimeType = (type) => type === "weapon" || type === "protection";
const crimeKind = (type) => type === "weapon" ? "weapon" : "defense";

function toolBasePrice(tool, type) {
  const item = getToolItem(type, tool?.tier);
  return Number(getToolPrice(type, tool?.tier, item?.price || 0) || item?.price || 0);
}
function getUpgradeInvestment(tool, type) {
  if (!tool) return 0;
  if (isCrimeType(type)) {
    const def=itemDef(crimeKind(type),tool.key); if(!def)return 0;
    return TOOL_UPGRADE_PCTS.slice(0, Number(tool.upgradeLevel||0)).reduce((s,p)=>s+Math.floor(def.price*p/100),0);
  }
  const base=toolBasePrice(tool,type), level=legacyUpgradeLevel(tool);
  return TOOL_UPGRADE_PCTS.slice(0,level).reduce((s,p)=>s+Math.floor(base*p/100),0);
}
function getNextUpgradeCost(tool,type) {
  if (isCrimeType(type)) return nextCrimeUpgradeCost(crimeKind(type),tool);
  const level=legacyUpgradeLevel(tool); if(level>=5)return 0;
  return Math.max(1,Math.floor(toolBasePrice(tool,type)*TOOL_UPGRADE_PCTS[level]/100));
}
function getRepairCost(tool,type) {
  if (isCrimeType(type)) return gearRepairCost(crimeKind(type),tool);
  const condition=getConditionPct(tool), maxCondition=Number(tool?.maxCondition||100);
  const repairable=Math.max(0,maxCondition-condition); if(repairable<=0.05)return 0;
  const base=toolBasePrice(tool,type), level=legacyUpgradeLevel(tool);
  return Math.max(1,Math.floor(base*REPAIR_MAX_PCT*(repairable/100)*(1+level*REPAIR_UPGRADE_SURCHARGE_PER_LEVEL)));
}
function getToolResaleValue(tool,type) {
  if(isCrimeType(type))return gearResaleValue(crimeKind(type),tool);
  const base=toolBasePrice(tool,type), upgrades=getUpgradeInvestment(tool,type), condition=getConditionPct(tool)/100;
  const factor=.20+.80*condition, invested=base+upgrades;
  const qualityMult={comum:1,boa:1.04,excelente:1.09,perfeita:1.15}[qualityDef(tool).key]||1;
  return Math.max(1,Math.min(Math.floor(invested*.60),Math.floor((base*.45*factor+upgrades*.30*factor)*qualityMult)));
}
function equipmentName(tool,type){
  if(isCrimeType(type))return itemDef(crimeKind(type),tool?.key)?.name || "Equipamento";
  return getToolName(tool,type);
}
function getEquipment(player,type,id){
  return isCrimeType(type) ? getCrimeGearById(player,crimeKind(type),id) : getToolById(player,type,id);
}


function getMaintenanceCost(tool,type){
  if(isCrimeType(type))return 0;
  const base=toolBasePrice(tool,type);
  const condition=getConditionPct(tool);
  if(condition<30)return 0;
  return Math.max(50,Math.floor(base*(0.025+(100-condition)/100*0.02)));
}
function getRestoreCost(tool,type){
  if(isCrimeType(type))return 0;
  const missing=Math.max(0,100-Number(tool?.maxCondition||100));
  if(!missing)return 0;
  const q=qualityDef(tool);
  return Math.max(500,Math.floor(toolBasePrice(tool,type)*(0.10+missing/100*0.55)*q.restoreMult));
}
async function maintainTool(player,type,toolId,{groupId}={}){
  if(isCrimeType(type))return {ok:false,reason:"unsupported"};
  const tool=getToolById(player,type,toolId);if(!tool)return {ok:false,reason:"notFound"};
  if(Number(tool.maintenanceUses||0)>0)return {ok:false,reason:"active",uses:tool.maintenanceUses};
  const cost=getMaintenanceCost(tool,type);if(!cost)return {ok:false,reason:"condition"};
  const paid=await removeGold(null,player,cost,{reason:"manutencao_ferramenta",category:"workshop",groupId,save:false});
  if(!paid.ok)return {ok:false,reason:"gold",cost};
  applyMaintenance(tool);
  player.stats.maintenance=Number(player.stats.maintenance||0)+1;
  await saveData({critical:true});
  return {ok:true,cost,tool,name:equipmentName(tool,type)};
}
async function restoreTool(player,type,toolId,{groupId}={}){
  if(isCrimeType(type))return {ok:false,reason:"unsupported"};
  const tool=getToolById(player,type,toolId);if(!tool)return {ok:false,reason:"notFound"};
  const cost=getRestoreCost(tool,type);if(!cost)return {ok:false,reason:"perfect"};
  const paid=await removeGold(null,player,cost,{reason:"restauracao_ferramenta",category:"workshop",groupId,save:false});
  if(!paid.ok)return {ok:false,reason:"gold",cost};
  const before=tool.maxCondition;
  restoreMaxCondition(tool,10);
  player.stats.restorations=Number(player.stats.restorations||0)+1;
  await saveData({critical:true});
  return {ok:true,cost,tool,name:equipmentName(tool,type),before,after:tool.maxCondition};
}

function setPending(player,action){player.pendingAction={...action,expiresAt:Date.now()+CONFIRM_TTL_MS};}
function clearPending(player){delete player.pendingAction;}
function getPending(player){
  const p=player.pendingAction;if(!p)return null;
  if(!p.expiresAt||p.expiresAt<=Date.now()){clearPending(player);return null;}
  return p;
}
async function requestRepair(player,type,toolId){
  const tool=getEquipment(player,type,toolId);if(!tool)return {ok:false,reason:"notFound"};
  const cost=getRepairCost(tool,type);if(!cost)return {ok:false,reason:"perfect"};
  setPending(player,{kind:"repair",type,toolId});
  await saveData({critical:true});
  return {ok:true,cost,tool,name:equipmentName(tool,type)};
}
async function requestSell(player,type,toolId){
  const tool=getEquipment(player,type,toolId);if(!tool)return {ok:false,reason:"notFound"};
  const value=getToolResaleValue(tool,type);
  setPending(player,{kind:"sell",type,toolId});
  await saveData({critical:true});
  return {ok:true,value,tool,name:equipmentName(tool,type)};
}
async function upgradeTool(player,type,toolId,{groupId}={}){
  if(isCrimeType(type)){
    const r=await upgradeCrimeGear(player,crimeKind(type),toolId,{groupId});
    if(r.ok)return {...r,tool:r.owned,name:equipmentName(r.owned,type)};
    return r;
  }
  const tool=getToolById(player,type,toolId);if(!tool)return {ok:false,reason:"notFound"};
  const level=legacyUpgradeLevel(tool);if(level>=5)return {ok:false,reason:"max"};
  const cost=getNextUpgradeCost(tool,type);
  const paid=await removeGold(null,player,cost,{reason:"melhoria_ferramenta",category:"workshop",groupId,save:false});
  if(!paid.ok)return {ok:false,reason:"gold",cost};
  tool.upgradeLevel=level+1;tool.level=tool.upgradeLevel>=5?"MAX":["I","II","III","IV","V"][tool.upgradeLevel]||"I";tool.updatedAt=Date.now();
  player.stats.upgrades=Number(player.stats.upgrades||0)+1;
  await saveData({critical:true});
  return {ok:true,cost,tool,level:tool.upgradeLevel,name:equipmentName(tool,type)};
}
async function confirmPending(player,{groupId}={}){
  const pending=getPending(player);if(!pending)return {ok:false,reason:"none"};
  const tool=getEquipment(player,pending.type,pending.toolId);
  if(!tool){clearPending(player);await saveData({critical:true});return {ok:false,reason:"notFound"};}
  const name=equipmentName(tool,pending.type);

  if(pending.kind==="repair"){
    if(isCrimeType(pending.type)){
      const r=await repairCrimeGear(player,crimeKind(pending.type),pending.toolId,{groupId});
      if(!r.ok)return r;
      clearPending(player);await saveData({critical:true});
      return {ok:true,kind:"repair",cost:r.cost,tool:r.owned,name};
    }
    const baseCost=getRepairCost(tool,pending.type);if(!baseCost){clearPending(player);await saveData({critical:true});return {ok:false,reason:"perfect"};}
    const discount=Math.max(0,Math.min(20,Number(player.rayCity?.recycling?.repairDiscountPct||0)));
    const cost=Math.max(1,Math.floor(baseCost*(1-discount/100)));
    const paid=await removeGold(null,player,cost,{reason:"reparo_ferramenta",category:"workshop",groupId,save:false});
    if(!paid.ok)return {ok:false,reason:"gold",cost};
    registerRepair(tool);player.stats.repairs=Number(player.stats.repairs||0)+1;
    if(discount>0)player.rayCity.recycling.repairDiscountPct=0;
    clearPending(player);await saveData({critical:true});
    return {ok:true,kind:"repair",cost,tool,name};
  }

  if(pending.kind==="sell"){
    if(isCrimeType(pending.type)){
      const r=await sellCrimeGear(player,crimeKind(pending.type),pending.toolId,{groupId});
      if(!r.ok)return r;
      clearPending(player);await saveData({critical:true});
      return {ok:true,kind:"sell",value:r.value,tool:r.owned,name};
    }
    const value=getToolResaleValue(tool,pending.type),slot=SLOT_BY_TYPE[pending.type],list=player.tools[slot];
    const wasEq=player.tools.equipped?.[slot]===tool.id||tool.equipped,idx=list.findIndex(t=>t.id===tool.id);
    if(idx<0)return {ok:false,reason:"notFound"};
    list.splice(idx,1);if(wasEq){player.tools.equipped[slot]=null;repairEquippedReference(player,pending.type);}
    await addGold(null,player,value,{reason:"revenda_ferramenta",category:"workshop",groupId,save:false});
    clearPending(player);await saveData({critical:true});
    return {ok:true,kind:"sell",value,tool,name};
  }
  clearPending(player);await saveData({critical:true});return {ok:false,reason:"none"};
}

export {
  CONFIRM_TTL_MS, getUpgradeInvestment, getNextUpgradeCost, getRepairCost, getToolResaleValue,
  requestRepair, requestSell, upgradeTool, confirmPending, getPending, clearPending, equipmentName,
  getMaintenanceCost, getRestoreCost, maintainTool, restoreTool
};
