import { RAYCITY_BACKPACKS, RAYCITY_FOODS, RAYCITY_TOOL_ITEMS } from "../config/raycity.config.js";
import { DEFENSE_ITEMS, WEAPON_ITEMS } from "../config/shop.config.js";
import { ensureCrimeGear, conditionPct, upgradeLevel } from "./crimeGearService.js";
import { getToolName, legacyUpgradeLevel, getConditionPct, qualityName } from "./toolService.js";
import { RAYCITY_RESOURCES, RAYCITY_RESIDUES } from "../config/gameplay.config.js";

const ITEM_BY_KEY = new Map([...RAYCITY_FOODS,...RAYCITY_BACKPACKS,...RAYCITY_TOOL_ITEMS].map(i=>[i.key,i]));
const TOOL_ITEM_BY_KEY = new Map(RAYCITY_TOOL_ITEMS.map(i=>[`${i.type}:${i.tier}`,i]));

function ensureRayInventory(player) {
  player.inventory ||= {};
  player.inventory.rayItems ||= {};
  player.inventory.backpack ||= "inicial";
  ensureCrimeGear(player);
  return player.inventory;
}
function getBackpackInfo(player) {
  const inv=ensureRayInventory(player);
  return RAYCITY_BACKPACKS.find(b=>b.key===inv.backpack)||RAYCITY_BACKPACKS[0];
}
function getInventoryWeight(player,extraItems=[]) {
  const inv=ensureRayInventory(player); let weight=0; const rows=[];
  for(const [key,qty] of Object.entries(inv.rayItems||{})) {
    if(!qty)continue; const item=ITEM_BY_KEY.get(key); if(!item)continue;
    const w=(item.weightKg||0)*qty; weight+=w; rows.push(`${qty}x ${item.name} — ${w.toFixed(1)}kg`);
  }
  for(const [key,qty] of Object.entries(inv.resources||{})) {
    const item=RAYCITY_RESOURCES[key];if(!item||!qty)continue;
    const w=(item.weightKg||0)*qty;weight+=w;rows.push(`${qty}x ${item.name} — ${w.toFixed(1)}kg`);
  }
  for(const [key,qty] of Object.entries(inv.residues||{})) {
    const item=RAYCITY_RESIDUES[key];if(!item||!qty)continue;
    const w=(item.weightKg||0)*qty;weight+=w;rows.push(`${qty}x ${item.name} ♻️ — ${w.toFixed(1)}kg`);
  }
  for(const type of ["fishingRod","pickaxe","axe"]) {
    for(const tool of (player.tools?.[type]||[])) {
      const item=TOOL_ITEM_BY_KEY.get(`${type}:${tool.tier}`);
      const w=item?.weightKg||0; weight+=w;
      const eq=tool.equipped?" • ✅":"";
      rows.push(`1x ${getToolName(tool,type)} • ${qualityName(tool)} • ${legacyUpgradeLevel(tool)}/5 • ${Math.round(getConditionPct(tool))}%${eq} — ${w.toFixed(1)}kg`);
    }
  }
  for(const owned of inv.weapons||[]) {
    const item=WEAPON_ITEMS[owned.key]; if(!item)continue;
    const w=Number(item.weightKg||0); weight+=w;
    const eq=owned.equipped?" • ✅":"";
    rows.push(`1x ⚔️ ${item.name} • ${upgradeLevel(owned)}/5 • ${Math.round(conditionPct(owned))}%${eq} — ${w.toFixed(1)}kg`);
  }
  for(const owned of inv.protections||[]) {
    const item=DEFENSE_ITEMS[owned.key]; if(!item)continue;
    const w=Number(item.weightKg||0); weight+=w;
    const eq=owned.equipped?" • ✅":"";
    rows.push(`1x 🛡️ ${item.name} • ${upgradeLevel(owned)}/5 • ${Math.round(conditionPct(owned))}%${eq} — ${w.toFixed(1)}kg`);
  }
  for(const extra of extraItems) weight+=(extra.weightKg||0)*(extra.quantity||1);
  player.inventory.weightKg=Number(weight.toFixed(1));
  return {weight,rows};
}
function canCarry(player,item,quantity=1) {
  const backpack=getBackpackInfo(player);
  const {weight}=getInventoryWeight(player,[{weightKg:item.weightKg||0,quantity}]);
  return {ok:weight<=backpack.capacityKg,weight,capacityKg:backpack.capacityKg,backpack};
}
export { ensureRayInventory,getBackpackInfo,getInventoryWeight,canCarry };
