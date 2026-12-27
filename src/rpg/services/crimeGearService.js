import { WEAPON_ITEMS, DEFENSE_ITEMS } from "../config/shop.config.js";
import { saveData } from "./persistenceService.js";
import { removeGold } from "./financeService.js";

const TABLES = { weapon: WEAPON_ITEMS, defense: DEFENSE_ITEMS };

function ensureCrimeGear(player) {
  player.inventory ||= {};
  player.inventory.weapons = Array.isArray(player.inventory.weapons) ? player.inventory.weapons : [];
  player.inventory.protections = Array.isArray(player.inventory.protections) ? player.inventory.protections : [];
  player.inventory.equippedCrime ||= { weapon:null, defense:null };
  return player.inventory;
}
function listByKind(player, kind) {
  const inv=ensureCrimeGear(player);
  return kind==="weapon" ? inv.weapons : inv.protections;
}
function itemDef(kind,key){ return TABLES[kind]?.[key] || null; }
function conditionPct(item){ return Math.max(0,Math.min(100,Math.round((100-Number(item?.durability||0))*10)/10)); }
function upgradeLevel(item){ return Math.max(0,Math.min(5,Number(item?.upgradeLevel||0))); }

function addCrimeGear(player,kind,key){
  const def=itemDef(kind,key); if(!def)return null;
  const list=listByKind(player,kind);
  const owned={ id:`${kind}_${Date.now()}_${Math.random().toString(36).slice(2,8)}`, key, durability:0, upgradeLevel:0, equipped:false };
  list.push(owned);
  const slot=kind==="weapon"?"weapon":"defense";
  const current=list.find(x=>x.id===player.inventory.equippedCrime[slot]);
  if(!current || def.rank > (itemDef(kind,current.key)?.rank||0)){
    list.forEach(x=>x.equipped=false); owned.equipped=true; player.inventory.equippedCrime[slot]=owned.id;
  }
  return owned;
}
function getEquippedCrimeGear(player,kind){
  const inv=ensureCrimeGear(player), slot=kind==="weapon"?"weapon":"defense", list=listByKind(player,kind);
  let item=list.find(x=>x.id===inv.equippedCrime[slot]) || list.find(x=>x.equipped);
  if((!item || Number(item.durability||0)>=100) && list.length){
    const usable=list.filter(x=>Number(x.durability||0)<100)
      .sort((a,b)=>(itemDef(kind,b.key)?.rank||0)-(itemDef(kind,a.key)?.rank||0));
    item=usable[0]||item||list[0];
  }
  if(item){list.forEach(x=>x.equipped=x.id===item.id);inv.equippedCrime[slot]=item.id;}
  return item||null;
}
function effectiveRank(player,kind){
  const owned=getEquippedCrimeGear(player,kind); if(!owned || Number(owned.durability||0)>=100)return {rank:0,owned:null,def:null,condition:0};
  const def=itemDef(kind,owned.key); if(!def)return {rank:0,owned:null,def:null,condition:0};
  const condition=conditionPct(owned)/100;
  const upgrade=Math.min(0.8, upgradeLevel(owned)*0.16);
  return {rank:(def.rank+upgrade)*(.55+.45*condition),owned,def,condition};
}
function applyCrimeGearWear(owned,severity=1){
  if(!owned)return {broke:false,loss:0};
  const before=Number(owned.durability||0);
  const loss=(0.8+Math.random()*2.2)*Math.max(.5,severity);
  owned.durability=Math.min(100,Math.round((before+loss)*10)/10);
  return {broke:before<100&&owned.durability>=100,loss:Math.round(loss*10)/10};
}
function gearRepairCost(kind,owned){
  const def=itemDef(kind,owned?.key); if(!def)return 0;
  const damage=Math.max(0,Math.min(100,Number(owned.durability||0)));
  return Math.floor(def.price*.25*(damage/100)*(1+upgradeLevel(owned)*.025));
}
function gearResaleValue(kind,owned){
  const def=itemDef(kind,owned?.key); if(!def)return 0;
  const cond=conditionPct(owned)/100, up=upgradeLevel(owned);
  const invested=def.price + [8,12,17,23,30].slice(0,up).reduce((s,p)=>s+Math.floor(def.price*p/100),0);
  const factor=.2+.8*cond;
  return Math.max(1,Math.min(Math.floor(invested*.55),Math.floor(def.price*.45*factor + (invested-def.price)*.30*factor)));
}
async function buyCrimeGear(player,kind,key,{groupId}={}){
  const def=itemDef(kind,key); if(!def)return {ok:false,reason:"invalid"};
  const paid=await removeGold(null,player,def.price,{reason:`loja_${kind}`,category:"shop",groupId,save:false});
  if(!paid.ok)return {ok:false,reason:"gold",price:def.price};
  const owned=addCrimeGear(player,kind,key); player.stats.shopPurchases=(player.stats.shopPurchases||0)+1;
  await saveData({critical:true}); return {ok:true,owned,def};
}

function getCrimeGearById(player,kind,id){
  return listByKind(player,kind).find(x=>x.id===id)||null;
}
function nextCrimeUpgradeCost(kind,owned){
  const def=itemDef(kind,owned?.key); if(!def)return 0;
  const lv=upgradeLevel(owned); if(lv>=5)return 0;
  return Math.max(1,Math.floor(def.price*[8,12,17,23,30][lv]/100));
}
async function upgradeCrimeGear(player,kind,id,{groupId}={}){
  const owned=getCrimeGearById(player,kind,id); if(!owned)return {ok:false,reason:"notFound"};
  const lv=upgradeLevel(owned); if(lv>=5)return {ok:false,reason:"max"};
  const cost=nextCrimeUpgradeCost(kind,owned);
  const paid=await removeGold(null,player,cost,{reason:`melhoria_${kind}`,category:"workshop",groupId,save:false});
  if(!paid.ok)return {ok:false,reason:"gold",cost};
  owned.upgradeLevel=lv+1;
  await saveData({critical:true});
  return {ok:true,cost,level:owned.upgradeLevel,owned};
}
async function repairCrimeGear(player,kind,id,{groupId}={}){
  const owned=getCrimeGearById(player,kind,id); if(!owned)return {ok:false,reason:"notFound"};
  const cost=gearRepairCost(kind,owned); if(!cost)return {ok:false,reason:"perfect"};
  const paid=await removeGold(null,player,cost,{reason:`reparo_${kind}`,category:"workshop",groupId,save:false});
  if(!paid.ok)return {ok:false,reason:"gold",cost};
  owned.durability=0;
  await saveData({critical:true});
  return {ok:true,cost,owned};
}
async function sellCrimeGear(player,kind,id,{groupId}={}){
  const owned=getCrimeGearById(player,kind,id); if(!owned)return {ok:false,reason:"notFound"};
  const value=gearResaleValue(kind,owned);
  const list=listByKind(player,kind),idx=list.findIndex(x=>x.id===id);
  if(idx<0)return {ok:false,reason:"notFound"};
  const inv=ensureCrimeGear(player),slot=kind==="weapon"?"weapon":"defense";
  const wasEq=inv.equippedCrime[slot]===id||owned.equipped;
  list.splice(idx,1);
  if(wasEq){inv.equippedCrime[slot]=null;getEquippedCrimeGear(player,kind);}
  const { addGold }=await import("./financeService.js");
  await addGold(null,player,value,{reason:`revenda_${kind}`,category:"workshop",groupId,save:false});
  await saveData({critical:true});
  return {ok:true,value,owned};
}

export { ensureCrimeGear,listByKind,itemDef,conditionPct,upgradeLevel,addCrimeGear,getEquippedCrimeGear,effectiveRank,applyCrimeGearWear,gearRepairCost,gearResaleValue,buyCrimeGear, getCrimeGearById, nextCrimeUpgradeCost, upgradeCrimeGear, repairCrimeGear, sellCrimeGear };
