import { getToolName, getConditionPct, legacyUpgradeLevel, qualityName } from "./toolService.js";
import { ensureCrimeGear, itemDef, conditionPct, upgradeLevel } from "./crimeGearService.js";

export function listPlayerTools(player) {
  const out=[];
  for(const type of ["pickaxe","fishingRod","axe"]){
    for(const tool of (player.tools?.[type]||[])){
      out.push({type,tool,name:getToolName(tool,type),condition:getConditionPct(tool),upgrade:legacyUpgradeLevel(tool),quality:qualityName(tool),maxCondition:Number(tool.maxCondition||100),crime:false});
    }
  }
  const inv=ensureCrimeGear(player);
  for(const owned of inv.weapons){
    const def=itemDef("weapon",owned.key); if(def)out.push({type:"weapon",tool:owned,name:def.name,condition:conditionPct(owned),upgrade:upgradeLevel(owned),crime:true});
  }
  for(const owned of inv.protections){
    const def=itemDef("defense",owned.key); if(def)out.push({type:"protection",tool:owned,name:def.name,condition:conditionPct(owned),upgrade:upgradeLevel(owned),crime:true});
  }
  return out;
}
export function findPlayerTool(player,args,{filter=()=>true}={}){
  const rows=listPlayerTools(player).filter(filter),raw=(args||[]).join(" ").trim();
  if(/^\d+$/.test(raw))return {rows,chosen:rows[Number(raw)-1]||null};
  const norm=v=>String(v||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g," ").trim();
  const q=norm(raw);
  return {rows,chosen:rows.find(r=>norm(r.name)===q||norm(r.name).includes(q))||null};
}
