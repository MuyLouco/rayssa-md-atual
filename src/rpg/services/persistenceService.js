import { readFile } from "fs/promises";
import { existsSync } from "node:fs";
import { persistenceConfig } from "../config/persistence.config.js";
import { logger } from "../../ferramentas/logger.js";
import { db } from "../../banco/db.js";
import { legacyProjectPath } from "../../config/dataPaths.js";
import { RAYCITY_BACKPACKS, RAYCITY_FOODS, RAYCITY_TOOL_ITEMS } from "../config/raycity.config.js";
import { WEAPON_ITEMS, DEFENSE_ITEMS } from "../config/shop.config.js";
import { RAYCITY_RESOURCES, RAYCITY_RESIDUES } from "../config/gameplay.config.js";

const DEFAULT_DATA = () => ({ version: persistenceConfig.currentVersion, groups: {} });
const MAIN_KEY = "main";
const RAYCITY_CLEANUP_VERSION = "cleanup-legacy-v3";
const BACKPACK_REPAIR_VERSION = "backpack-repair-v2";

let cache = null;
let saveTimer = null;
let lastBackupAt = 0;
let saving = false;
let pendingCriticalSave = false;

db.exec(`
  CREATE TABLE IF NOT EXISTS rpg_state (
    key        TEXT PRIMARY KEY,
    value      TEXT NOT NULL,
    updated_at INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS rpg_state_backups (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    tag        TEXT NOT NULL,
    value      TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
`);

const Q = {
  get: db.prepare("SELECT value FROM rpg_state WHERE key=?"),
  set: db.prepare(`
    INSERT INTO rpg_state(key,value,updated_at) VALUES(?,?,?)
    ON CONFLICT(key) DO UPDATE SET value=excluded.value, updated_at=excluded.updated_at
  `),
  backup: db.prepare("INSERT INTO rpg_state_backups(tag,value,created_at) VALUES(?,?,?)"),
  backups: db.prepare("SELECT id, tag, created_at FROM rpg_state_backups ORDER BY id DESC"),
  latestBackup: db.prepare("SELECT value FROM rpg_state_backups ORDER BY id DESC LIMIT 1"),
  countBackups: db.prepare("SELECT COUNT(*) as total FROM rpg_state_backups"),
  cleanupBackups: db.prepare(`
    DELETE FROM rpg_state_backups
    WHERE id NOT IN (
      SELECT id FROM rpg_state_backups ORDER BY id DESC LIMIT ?
    )
  `),
};


const FOOD_BY_KEY = new Map(RAYCITY_FOODS.map(i=>[i.key,i]));
const TOOL_BY_TYPE_TIER = new Map(RAYCITY_TOOL_ITEMS.map(i=>[`${i.type}:${i.tier}`,i]));

function storedInventoryWeight(player) {
  let weight=0;
  const inv=player?.inventory||{};
  for(const [key,qty] of Object.entries(inv.rayItems||{})){
    const item=FOOD_BY_KEY.get(key) || RAYCITY_BACKPACKS.find(b=>b.key===key);
    if(item) weight += Number(item.weightKg||0) * Math.max(0,Number(qty)||0);
  }
  for(const [key,qty] of Object.entries(inv.resources||{})){
    const item=RAYCITY_RESOURCES[key];
    if(item) weight += Number(item.weightKg||0) * Math.max(0,Number(qty)||0);
  }
  for(const [key,qty] of Object.entries(inv.residues||{})){
    const item=RAYCITY_RESIDUES[key];
    if(item) weight += Number(item.weightKg||0) * Math.max(0,Number(qty)||0);
  }
  for(const type of ["fishingRod","pickaxe","axe"]){
    for(const tool of (player?.tools?.[type]||[])){
      const item=TOOL_BY_TYPE_TIER.get(`${type}:${tool.tier}`);
      weight += Number(item?.weightKg||0);
    }
  }
  for(const owned of (inv.weapons||[])) weight += Number(WEAPON_ITEMS[owned.key]?.weightKg||0);
  for(const owned of (inv.protections||[])) weight += Number(DEFENSE_ITEMS[owned.key]?.weightKg||0);
  return Math.round(weight*10)/10;
}

function repairBackpackState(player) {
  player.inventory ||= {};
  player.metadata ||= {};
  if(player.metadata.backpackRepairVersion===BACKPACK_REPAIR_VERSION) return false;

  const legacyMap = {
    cargueira: "reforcada",   // antiga 40kg -> nova 40kg
    expedicao: "trilha",      // antiga 60kg -> nova 60kg
    premium: "carga",         // antiga 85kg -> nova 85kg
  };

  // 1) Migração legítima de mochilas antigas conhecidas.
  if(legacyMap[player.inventory.backpack]) {
    player.inventory.backpack = legacyMap[player.inventory.backpack];
    player.metadata.backpackLegacyMigrated = true;
  }

  // 2) Corrige especificamente o erro do Patch 8.3:
  // quem estava em "inicial" e foi promovido automaticamente só por excesso de peso
  // volta para "inicial". Não remove item algum.
  const wasAutoRepairV1 = player.metadata.backpackRepairVersion === "backpack-repair-v1";
  const repairedAt = Number(player.metadata.backpackRepairedAt || 0);
  const currentKey = String(player.inventory.backpack || "inicial");
  const upgradedByV1 = wasAutoRepairV1 && repairedAt > 0 && !player.metadata.backpackLegacyMigrated;

  if(upgradedByV1 && currentKey !== "inicial") {
    player.inventory.backpack = "inicial";
    player.metadata.backpackRollbackV2 = true;
    player.metadata.backpackRollbackAt = Date.now();
  }

  if(!RAYCITY_BACKPACKS.some(b=>b.key===player.inventory.backpack)) {
    player.inventory.backpack = "inicial";
  }

  const weight = storedInventoryWeight(player);
  player.inventory.weightKg = weight;
  player.metadata.backpackRepairVersion = BACKPACK_REPAIR_VERSION;
  player.metadata.backpackRepairedAt = Date.now();
  return true;
}


function qualityFromStableId(id){
  let h=0;for(const ch of String(id||""))h=(h*31+ch.charCodeAt(0))>>>0;
  const r=h%100;
  return r<62?"comum":r<87?"boa":r<97?"excelente":"perfeita";
}
function migrateRayCityV9(p){
  p.metadata ||= {};
  if(p.metadata.rayCityV9_3Migration)return false;
  p.inventory ||= {};p.inventory.resources ||= {};p.inventory.residues ||= {};
  p.rayCity ||= {};
  p.rayCity.collection ||= {};
  p.rayCity.achievements ||= {};
  p.rayCity.titles ||= [];
  if(!("activeTitle" in p.rayCity))p.rayCity.activeTitle=null;
  p.rayCity.property ||= {key:null,purchasedAt:null};
  p.rayCity.storage ||= {items:{},resources:{},tools:[]};
  p.rayCity.storage.items ||= {};p.rayCity.storage.resources ||= {};
  if(!Array.isArray(p.rayCity.storage.tools))p.rayCity.storage.tools=[];
  if(!("orders" in p.rayCity))p.rayCity.orders=null;
  // Dicas V9.2: apenas inicializa estado. Nunca dispara mensagens durante migração/restart.
  p.rayCity.tips ||= {enabled:true,actionCount:0,lastTipAt:0,lastTipAction:0,seen:{},cycles:{hunger:0,energy:0}};
  p.rayCity.recycling ||= {points:0,totalLoads:0,repairDiscountPct:0};

  for(const type of ["pickaxe","fishingRod","axe"]){
    for(const tool of (p.tools?.[type]||[])){
      if(!tool.quality)tool.quality=qualityFromStableId(tool.id);
      if(!Number.isFinite(Number(tool.maxCondition)))tool.maxCondition=100;
      if(!Number.isInteger(tool.repairsCount))tool.repairsCount=0;
      if(!Number.isInteger(tool.maintenanceUses))tool.maintenanceUses=0;
    }
  }
  // Repara coleção da primeira V9: preserva descobertas e reconcilia
  // recursos que já estão na mochila/depósito.
  for(const [key,entry] of Object.entries(p.rayCity.collection||{})){
    if(!RAYCITY_RESOURCES[key]){ delete p.rayCity.collection[key]; continue; }
    if(!entry || typeof entry!=="object") p.rayCity.collection[key]={firstAt:Date.now(),found:1};
    else {
      entry.firstAt ||= Date.now();
      entry.found=Math.max(1,Number(entry.found||entry.count||0));
    }
  }
  for(const key of Object.keys(RAYCITY_RESOURCES)){
    const owned=Number(p.inventory?.resources?.[key]||0)+Number(p.rayCity?.storage?.resources?.[key]||0);
    if(owned>0 && !p.rayCity.collection[key]) p.rayCity.collection[key]={firstAt:Date.now(),found:owned};
  }

  p.stats ||= {};
  p.stats.maintenance=Number(p.stats.maintenance||0);
  p.stats.restorations=Number(p.stats.restorations||0);
  p.metadata.rayCityV9Migration=true;
  p.metadata.rayCityV9MigratedAt ||= Date.now();
  p.metadata.rayCityV9_1Migration=true;
  p.metadata.rayCityV9_1MigratedAt ||= Date.now();
  p.metadata.rayCityV9_2Migration=true;
  p.metadata.rayCityV9_2MigratedAt ||= Date.now();
  p.metadata.rayCityV9_3Migration=true;
  p.metadata.rayCityV9_3MigratedAt=Date.now();
  return true;
}

function validateAndRepair(data) {
  if (!data || typeof data !== "object") return DEFAULT_DATA();
  if (typeof data.version !== "number") data.version = persistenceConfig.currentVersion;
  if (!data.groups || typeof data.groups !== "object") data.groups = {};
  for (const groupId of Object.keys(data.groups)) {
    const g = data.groups[groupId];
    if (!g || typeof g !== "object") {
      delete data.groups[groupId];
      continue;
    }
    g.config ||= {};
    if (typeof g.config.enabled !== "boolean") g.config.enabled = false;
    g.players ||= {};
    g.logs ||= [];
    if (!Array.isArray(g.logs)) g.logs = [];
    g.metadata ||= { version: persistenceConfig.currentVersion };
    for (const userId of Object.keys(g.players)) {
      const p = g.players[userId];
      if (!p || typeof p !== "object") {
        delete g.players[userId];
        continue;
      }
      p.economy ||= {};
      const eco = p.economy;
      eco.wallet = Number.isFinite(eco.wallet) && eco.wallet >= 0 ? Math.floor(eco.wallet) : 0;
      eco.bank = Number.isFinite(eco.bank) && eco.bank >= 0 ? Math.floor(eco.bank) : 0;
      eco.totalEarned ||= 0;
      eco.totalSpent ||= 0;
      eco.totalStolen ||= 0;
      eco.totalLost ||= 0;
      eco.netProfit ||= 0;
      eco.history ||= [];
      p.profession ||= { id: null, totalShifts: 0, totalEarned: 0, todayCount: 0, lastUsedAt: null, lastResetDay: null };
      p.profession.totalShifts ||= 0;
      p.profession.totalEarned ||= 0;
      p.missions ||= { day: null, daily: [], totalClaimed: 0 };
      p.investments ||= [];
      if (!Array.isArray(p.investments)) p.investments = [];
      if (!Array.isArray(p.missions.daily)) p.missions.daily = [];
      p.missions.totalClaimed ||= 0;
      p.inventory ||= {};
      p.inventory.rayItems ||= {};
      p.rayCity ||= {};
      p.metadata ||= {};
      migrateRayCityV9(p);
      repairBackpackState(p);

      // Migração única: remove resíduos de sistemas do RPG antigo sem tocar
      // em Gold, banco, ferramentas, mochila, alimentos, empregos ou atividades.
      if (p.metadata.rayCityCleanupVersion !== RAYCITY_CLEANUP_VERSION) {
        delete p.inventory.blackMarketItems;
        delete p.inventory.boxes;
        delete p.inventory.defenses; // proteções antigas, substituídas pelo sistema novo
        if (p.tools) {
          delete p.tools.weapon;
          delete p.tools.protection;
          if (p.tools.equipped) {
            delete p.tools.equipped.weapon;
            delete p.tools.equipped.protection;
          }
        }
        delete p.achievements;
        delete p.prison;
        p.inventory.defenses = [];
        if (p.stats && typeof p.stats === "object") {
          delete p.stats.blackMarketPurchases;
          delete p.stats.boxesOpened;
        }
        p.metadata.rayCityCleanupVersion = RAYCITY_CLEANUP_VERSION;
        p.metadata.rayCityCleanupAt = Date.now();
      }
    }
  }
  return data;
}

async function tryReadLegacyJson() {
  const paths = [
    legacyProjectPath("dados", "rpg-data.json"),
    legacyProjectPath("src", "data", "rpg-data.json"),
  ];
  for (const p of paths) {
    if (!existsSync(p)) continue;
    try {
      const raw = await readFile(p, "utf8");
      return JSON.parse(raw);
    } catch (e) {
      logger.warn?.(`[RPG][SQLITE] Falha ao importar JSON antigo ${p}: ${e.message}`);
    }
  }
  return null;
}

async function ensureStoredState() {
  const row = Q.get.get(MAIN_KEY);
  if (row?.value) return;
  const legacy = await tryReadLegacyJson();
  const initial = validateAndRepair(legacy || DEFAULT_DATA());
  Q.set.run(MAIN_KEY, JSON.stringify(initial), Date.now());
}

async function loadData() {
  if (cache) return cache;
  await ensureStoredState();
  try {
    const row = Q.get.get(MAIN_KEY);
    cache = validateAndRepair(JSON.parse(row?.value || "{}"));
  } catch (e) {
    logger.error(`[RPG][SQLITE] Falha ao ler estado: ${e.message}. Tentando backup mais recente.`);
    const restored = await restoreFromLatestBackup();
    cache = restored ? validateAndRepair(restored) : DEFAULT_DATA();
  }
  return cache;
}

function getDataSync() {
  return cache || DEFAULT_DATA();
}

async function listBackups() {
  return Q.backups.all();
}

async function createBackup(tag = "auto") {
  if (!persistenceConfig.backups.enabled || !cache) return null;
  try {
    Q.backup.run(String(tag), JSON.stringify(cache), Date.now());
    if (persistenceConfig.backups.autoCleanup) {
      const total = Q.countBackups.get()?.total || 0;
      if (total > persistenceConfig.backups.maxBackups) Q.cleanupBackups.run(persistenceConfig.backups.maxBackups);
    }
    return true;
  } catch (e) {
    logger.error(`[RPG][SQLITE] Falha ao criar backup: ${e.message}`);
    return null;
  }
}

async function restoreFromLatestBackup() {
  try {
    const row = Q.latestBackup.get();
    return row?.value ? JSON.parse(row.value) : null;
  } catch {
    return null;
  }
}

async function writeAtomic() {
  Q.set.run(MAIN_KEY, JSON.stringify(cache), Date.now());
}

async function saveData({ critical = false } = {}) {
  if (!cache) return;

  if (critical) {
    pendingCriticalSave = false;
    if (saveTimer) { clearTimeout(saveTimer); saveTimer = null; }

    const now = Date.now();
    if (now - lastBackupAt > persistenceConfig.backups.minIntervalMs) {
      lastBackupAt = now;
      await createBackup("auto");
    }

    if (saving) {
      pendingCriticalSave = true;
      return;
    }
    saving = true;
    try {
      await writeAtomic();
    } catch (e) {
      logger.error(`[RPG][SQLITE] Falha crítica ao salvar: ${e.message}`);
    } finally {
      saving = false;
      if (pendingCriticalSave) {
        pendingCriticalSave = false;
        await saveData({ critical: true });
      }
    }
    return;
  }

  if (saveTimer) return;
  saveTimer = setTimeout(async () => {
    saveTimer = null;
    if (saving) return;
    saving = true;
    try {
      await writeAtomic();
    } catch (e) {
      logger.error(`[RPG][SQLITE] Falha ao salvar em lote: ${e.message}`);
    } finally {
      saving = false;
    }
  }, persistenceConfig.batchSaveDebounceMs);
}

export {
  loadData,
  getDataSync,
  saveData,
  createBackup,
  restoreFromLatestBackup,
  listBackups,
};
