import { db } from "../../banco/db.js";
import {
  RAYCITY_BACKPACKS,
  RAYCITY_FOODS,
  RAYCITY_TOOL_ITEMS,
  findRayCityShopItem,
} from "../config/raycity.config.js";

const PREFIX = "raycity:";

const getCfg = db.prepare("SELECT value FROM config WHERE key=?");
const setCfg = db.prepare(`
  INSERT INTO config(key,value) VALUES(?,?)
  ON CONFLICT(key) DO UPDATE SET value=excluded.value
`);
const delCfg = db.prepare("DELETE FROM config WHERE key=?");

const ACTIVITY_ALIASES = {
  trabalhar: "profession",
  trabalho: "profession",
  emprego: "profession",
  profession: "profession",
  profissao: "profession",
  profissão: "profession",
  pescar: "fishing",
  pesca: "fishing",
  fishing: "fishing",
  minerar: "mining",
  mineracao: "mining",
  mineração: "mining",
  mining: "mining",
  lenhar: "woodcutting",
  lenha: "woodcutting",
  woodcutting: "woodcutting",
  explorar: "explore",
  explore: "explore",
};

const ACTIVITY_LABELS = {
  profession: "trabalhar",
  fishing: "pescar",
  mining: "minerar",
  woodcutting: "lenhar",
  explore: "explorar",
};

function cfgKey(kind, id) {
  return `${PREFIX}${kind}:${id}`;
}


// Patch 5: os preços das ferramentas foram totalmente rebalanceados.
// Remove uma única vez overrides antigos de preço para a nova tabela entrar limpa.
const TOOL_PRICE_SCHEMA_KEY = `${PREFIX}migration:tool_prices_v5`;
try {
  const migrated = getCfg.get(TOOL_PRICE_SCHEMA_KEY);
  if (!migrated) {
    for (const item of RAYCITY_TOOL_ITEMS) delCfg.run(cfgKey("price", item.key));
    setCfg.run(TOOL_PRICE_SCHEMA_KEY, "1");
  }
} catch {}

function getNumber(key, fallback) {
  const row = getCfg.get(key);
  const n = Number(row?.value);
  return Number.isFinite(n) ? n : fallback;
}

function setNumber(key, value) {
  setCfg.run(key, String(value));
}

function resetKey(key) {
  delCfg.run(key);
}

function allShopItems() {
  return [...RAYCITY_FOODS, ...RAYCITY_BACKPACKS, ...RAYCITY_TOOL_ITEMS];
}

function findShopItem(query) {
  return findRayCityShopItem(query);
}

function getItemPrice(item) {
  if (!item) return 0;
  return getNumber(cfgKey("price", item.key), item.price || 0);
}

function itemWithPrice(item) {
  return item ? { ...item, price: getItemPrice(item) } : null;
}

function getShopItemsWithPrices(items) {
  return items.map(itemWithPrice);
}

function setItemPrice(item, price) {
  const value = Math.max(0, Math.floor(Number(price) || 0));
  setNumber(cfgKey("price", item.key), value);
  return value;
}

function resetItemPrice(item) {
  resetKey(cfgKey("price", item.key));
}

function getToolPrice(type, tier, fallback) {
  const item = RAYCITY_TOOL_ITEMS.find((i) => i.type === type && i.tier === tier);
  return item ? getItemPrice(item) : fallback;
}

function normalizeActivity(value) {
  const key = String(value || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
  return ACTIVITY_ALIASES[key] || null;
}

function getActivityCooldown(activityKey, fallback) {
  return getNumber(cfgKey("cooldown", activityKey), fallback);
}

function setActivityCooldown(activityKey, minutes) {
  const value = Math.max(0, Math.floor(Number(minutes) || 0));
  setNumber(cfgKey("cooldown", activityKey), value);
  return value;
}

function resetActivityCooldown(activityKey) {
  resetKey(cfgKey("cooldown", activityKey));
}

export {
  ACTIVITY_LABELS,
  allShopItems,
  findShopItem,
  getItemPrice,
  itemWithPrice,
  getShopItemsWithPrices,
  setItemPrice,
  resetItemPrice,
  getToolPrice,
  normalizeActivity,
  getActivityCooldown,
  setActivityCooldown,
  resetActivityCooldown,
};
