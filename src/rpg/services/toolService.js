// RAY CITY — ferramentas: inventário, equipamento, melhoria, condição e bônus silenciosos.

import { generateId } from "../utils/id.js";
import { TOOL_TYPE_LABELS, DURABILITY_BY_BAND, toolBand, TOOL_STATES } from "../config/tools.config.js";
import { getRayCityToolItem } from "../config/raycity.config.js";
import { TOOL_QUALITIES, TOOL_PERMANENT_WEAR } from "../config/gameplay.config.js";

const SLOT_BY_TYPE = { pickaxe: "pickaxe", fishingRod: "fishingRod", axe: "axe" };

function weightedQuality() {
  const total=TOOL_QUALITIES.reduce((s,q)=>s+q.weight,0);
  let roll=Math.random()*total;
  for(const q of TOOL_QUALITIES){ roll-=q.weight; if(roll<=0)return q; }
  return TOOL_QUALITIES[0];
}
function qualityDef(tool){ return TOOL_QUALITIES.find(q=>q.key===tool?.quality)||TOOL_QUALITIES[0]; }
function qualityName(tool){ return qualityDef(tool).name; }
function ensureToolMeta(tool){
  if(!tool.quality) tool.quality="comum";
  if(!Number.isFinite(Number(tool.maxCondition))) tool.maxCondition=100;
  tool.maxCondition=Math.max(TOOL_PERMANENT_WEAR.minMaxCondition,Math.min(100,Number(tool.maxCondition)));
  if(!Number.isInteger(tool.repairsCount)) tool.repairsCount=0;
  if(!Number.isInteger(tool.maintenanceUses)) tool.maintenanceUses=0;
  return tool;
}

function legacyUpgradeLevel(tool) {
  if (Number.isInteger(tool?.upgradeLevel)) return Math.max(0, Math.min(5, tool.upgradeLevel));
  const map = { I: 0, II: 1, III: 2, IV: 3, V: 4, MAX: 5 };
  return map[tool?.level] ?? 0;
}

function ensureToolsShape(player) {
  player.tools ||= {};
  player.tools.pickaxe = Array.isArray(player.tools.pickaxe) ? player.tools.pickaxe : [];
  player.tools.fishingRod = Array.isArray(player.tools.fishingRod) ? player.tools.fishingRod : [];
  player.tools.axe = Array.isArray(player.tools.axe) ? player.tools.axe : [];
  player.tools.equipped ||= {};
  for (const slot of Object.values(SLOT_BY_TYPE)) {
    if (!(slot in player.tools.equipped)) player.tools.equipped[slot] = null;
    for (const tool of player.tools[slot]) {
      tool.upgradeLevel = legacyUpgradeLevel(tool);
      // Internamente durability continua sendo DANO: 0 = perfeita, 100 = quebrada.
      const d = Number(tool.durability);
      tool.durability = Number.isFinite(d) ? Math.max(0, Math.min(100, d)) : 0;
      if (typeof tool.equipped !== "boolean") tool.equipped = false;
      ensureToolMeta(tool);
    }
  }
  return player.tools;
}

function getToolItem(type, tier) {
  return getRayCityToolItem(type, tier);
}

function getToolName(tool, type = tool?.type) {
  return getToolItem(type, tool?.tier)?.name || TOOL_TYPE_LABELS[type]?.name || "Ferramenta";
}

function getToolRank(tool, type = tool?.type) {
  return Number(getToolItem(type, tool?.tier)?.rank || 1);
}

function getConditionPct(tool) {
  ensureToolMeta(tool);
  const physical=100-Number(tool?.durability||0);
  return Math.max(0,Math.min(tool.maxCondition,Math.round(physical*10)/10));
}

function repairEquippedReference(player, type) {
  ensureToolsShape(player);
  const slot = SLOT_BY_TYPE[type];
  if (!slot) return null;
  const list = player.tools[slot];
  let tool = player.tools.equipped[slot] ? list.find((t) => t.id === player.tools.equipped[slot]) : null;
  if (!tool) tool = list.find((t) => t.equipped) || null;
  if (!tool && list.length) tool = list.find((t) => Number(t.durability || 0) < 100) || list[0];
  for (const t of list) t.equipped = !!tool && t.id === tool.id;
  player.tools.equipped[slot] = tool?.id || null;
  return tool;
}

function createTool(type, tier) {
  const now=Date.now(), quality=weightedQuality();
  return {
    id:generateId("tool"),type,tier,upgradeLevel:0,durability:0,equipped:false,
    quality:quality.key,maxCondition:100,repairsCount:0,maintenanceUses:0,
    createdAt:now,updatedAt:now
  };
}

function addTool(player, type, tier) {
  ensureToolsShape(player);
  const slot = SLOT_BY_TYPE[type];
  const tool = createTool(type, tier);
  player.tools[slot].push(tool);
  const current = repairEquippedReference(player, type);
  // Nova ferramenta melhor assume o slot automaticamente; ferramenta inferior fica na mochila.
  if (!current || getToolRank(tool, type) > getToolRank(current, type)) equipTool(player, type, tool.id);
  return tool;
}

function getEquippedTool(player, type) { return repairEquippedReference(player, type); }
function getToolById(player, type, toolId) {
  ensureToolsShape(player);
  return player.tools[SLOT_BY_TYPE[type]]?.find((t) => t.id === toolId) || null;
}
function equipTool(player, type, toolId) {
  ensureToolsShape(player);
  const slot = SLOT_BY_TYPE[type];
  const tool = getToolById(player, type, toolId);
  if (!tool) return false;
  for (const t of player.tools[slot]) t.equipped = false;
  tool.equipped = true;
  player.tools.equipped[slot] = tool.id;
  return true;
}

function randomFloat(min, max) { return min + Math.random() * (max - min); }

// Desgaste variável por faixa + intensidade do evento. Retorna true apenas quando quebra nesta ação.
function applyDurabilityLoss(tool, category="common", extraMult=1) {
  if(!tool)return false;
  ensureToolMeta(tool);
  if(getConditionPct(tool)<=0)return false;
  const rank=getToolRank(tool), band=toolBand(rank), range=DURABILITY_BY_BAND[band];
  const eventMult={loss:1.45,legendary:1.18,rare:1.08,good:0.96,common:0.86}[category]||1;
  const q=qualityDef(tool);
  const maintenanceMult=tool.maintenanceUses>0 ? (1-TOOL_PERMANENT_WEAR.maintenanceWearReductionPct/100) : 1;
  const before=getConditionPct(tool);
  const loss=randomFloat(range.min,range.max)*eventMult*q.wearMult*maintenanceMult*Math.max(.2,Number(extraMult)||1);
  tool.durability=Math.min(100,Math.round((Number(tool.durability||0)+loss)*10)/10);
  if(tool.maintenanceUses>0) tool.maintenanceUses-=1;
  tool.updatedAt=Date.now();
  return before>0 && getConditionPct(tool)<=0;
}

function getDurabilityLabel(tool) {
  const condition = getConditionPct(tool);
  return TOOL_STATES.find((s) => condition >= s.minCondition)?.label || "Quebrada";
}

// A melhoria aproxima a ferramenta da próxima, mas nunca a ultrapassa.
function effectivePower(tool, type = tool?.type) {
  const rank = getToolRank(tool, type);
  const up = legacyUpgradeLevel(tool);
  return Math.min(14, rank + (rank < 14 ? 0.80 * (up / 5) : 0.35 * (up / 5)));
}

function getToolBonus(player, type) {
  const tool = getEquippedTool(player, type);
  if (!tool || Number(tool.durability || 0) >= 100) {
    return { goldBonusPct: 0, rareChanceBonus: 0, riskReduction: 0, hasTool: false, broken: !!tool && Number(tool.durability || 0) >= 100, tool };
  }
  const power=effectivePower(tool,type), q=qualityDef(tool);
  const progress=(power-1)/13;
  const qualityBonus={comum:0,boa:1,excelente:2,perfeita:3}[q.key]||0;
  return {
    goldBonusPct:Math.round((progress*18+qualityBonus)*10)/10,
    rareChanceBonus:Math.round((progress*8+qualityBonus*.35)*10)/10,
    riskReduction:Math.round(progress*4*10)/10,
    hasTool:true,broken:false,tool,power,rank:getToolRank(tool,type),quality:q.key,
  };
}

function registerRepair(tool){
  ensureToolMeta(tool);
  tool.repairsCount+=1;
  if(tool.repairsCount%TOOL_PERMANENT_WEAR.repairsPerStep===0){
    tool.maxCondition=Math.max(
      TOOL_PERMANENT_WEAR.minMaxCondition,
      tool.maxCondition-TOOL_PERMANENT_WEAR.maxConditionLossPerStep
    );
  }
  tool.durability=Math.max(0,100-tool.maxCondition);
  tool.updatedAt=Date.now();
  return tool;
}
function applyMaintenance(tool){
  ensureToolMeta(tool);
  tool.maintenanceUses=TOOL_PERMANENT_WEAR.maintenanceUses;
  tool.updatedAt=Date.now();
  return tool;
}
function restoreMaxCondition(tool,amount=10){
  ensureToolMeta(tool);
  tool.maxCondition=Math.min(100,tool.maxCondition+Math.max(1,Number(amount)||10));
  if(getConditionPct(tool)>tool.maxCondition) tool.durability=100-tool.maxCondition;
  tool.updatedAt=Date.now();
  return tool;
}

function toolLabel(type) { return TOOL_TYPE_LABELS[type] || { name: type, emoji: "🔧" }; }

export {
  createTool, addTool, getEquippedTool, getToolById, equipTool, applyDurabilityLoss,
  getDurabilityLabel, getToolBonus, toolLabel, SLOT_BY_TYPE, ensureToolsShape,
  repairEquippedReference, getToolItem, getToolName, getToolRank, getConditionPct,
  legacyUpgradeLevel, effectivePower, qualityDef, qualityName, ensureToolMeta,
  registerRepair, applyMaintenance, restoreMaxCondition,
};
