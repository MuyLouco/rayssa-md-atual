// RAY CITY — compras da loja.
import { RAYCITY_TOOL_ITEMS } from "../config/raycity.config.js";
import { DEFENSE_ITEMS, WEAPON_ITEMS } from "../config/shop.config.js";
import { buyCrimeGear } from "./crimeGearService.js";
import { removeGold } from "./financeService.js";
import { addTool } from "./toolService.js";
import { saveData } from "./persistenceService.js";
import { getToolPrice as getRayToolPrice } from "./rayCitySettingsService.js";

const TOOL_TYPES = ["pickaxe","fishingRod","axe"];

function getToolPrice(tier, type = null) {
  const item = RAYCITY_TOOL_ITEMS.find((i) => i.tier === tier && (!type || i.type === type));
  if (!item) return null;
  return type ? getRayToolPrice(type, tier, item.price) : item.price;
}

async function buyTool(player, type, tier, { groupId } = {}) {
  const item = RAYCITY_TOOL_ITEMS.find((i) => i.type === type && i.tier === tier);
  if (!item) return { ok:false, reason:"invalidTier" };
  const price = getToolPrice(tier, type);
  const res = await removeGold(null, player, price, { reason:"loja_ferramenta", category:"shop", groupId, save:false });
  if (!res.ok) return { ok:false, reason:"insufficientFunds", price };
  const tool = addTool(player, type, tier);
  player.stats.shopPurchases = Number(player.stats.shopPurchases || 0) + 1;
  await saveData({ critical:true });
  return { ok:true, tool, price };
}

async function buyDefense(player, key, { groupId } = {}) {
  return buyCrimeGear(player, "defense", key, { groupId });
}
async function buyWeapon(player, key, { groupId } = {}) {
  return buyCrimeGear(player, "weapon", key, { groupId });
}

function listCatalog() { return { tools:RAYCITY_TOOL_ITEMS, defenses:Object.entries(DEFENSE_ITEMS).map(([key,v])=>({key,...v})), weapons:Object.entries(WEAPON_ITEMS).map(([key,v])=>({key,...v})) }; }
export { buyTool, buyDefense, buyWeapon, listCatalog, getToolPrice, TOOL_TYPES };
