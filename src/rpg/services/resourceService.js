import { RAYCITY_RESOURCES, RAYCITY_RESIDUES, RESIDUE_CHANCE_PCT, RESOURCE_POOLS, ACTIVITY_RARE_EVENTS } from "../config/gameplay.config.js";
import { canCarry } from "./rayCityInventoryService.js";

function ensureResourceState(player){
  player.inventory ||= {};
  player.inventory.resources ||= {};
  player.inventory.residues ||= {};
  player.rayCity ||= {};
  player.rayCity.collection ||= {};
  return player.inventory.resources;
}
function resourceDef(key){ return RAYCITY_RESOURCES[key]||null; }
function resourcesFor(activity,category){
  return (RESOURCE_POOLS[activity]?.[category]||[]).map(k=>({key:k,...RAYCITY_RESOURCES[k]}));
}
function pick(arr){ return arr?.length?arr[Math.floor(Math.random()*arr.length)]:null; }
function pickResource(activity,category){ return pick(resourcesFor(activity,category)); }
function addResource(player,key,qty=1){
  const def=resourceDef(key);if(!def)return {ok:false,reason:"notFound"};
  ensureResourceState(player);
  const carry=canCarry(player,{weightKg:def.weightKg||0},qty);
  if(!carry.ok)return {ok:false,reason:"capacity",carry};
  player.inventory.resources[key]=(player.inventory.resources[key]||0)+qty;
  return {ok:true,qty,total:player.inventory.resources[key]};
}
function removeResource(player,key,qty=1){
  ensureResourceState(player);
  const have=Number(player.inventory.resources[key]||0);
  if(qty<=0||have<qty)return false;
  const left=have-qty;
  if(left>0)player.inventory.resources[key]=left;else delete player.inventory.resources[key];
  return true;
}
function discoverResource(player,key){
  ensureResourceState(player);
  if(player.rayCity.collection[key])return false;
  player.rayCity.collection[key]={firstAt:Date.now(),count:1};
  return true;
}
function incrementCollection(player,key){
  ensureResourceState(player);
  const first=!player.rayCity.collection[key];
  if(first)player.rayCity.collection[key]={firstAt:Date.now(),found:0};
  player.rayCity.collection[key].found=Number(player.rayCity.collection[key].found||player.rayCity.collection[key].count||0)+1;
  return first;
}
function reconcileCollection(player){
  ensureResourceState(player);
  let changed=false;
  // Recursos ainda guardados no inventário/depósito provam que já foram encontrados.
  // Soma os dois locais antes de criar a entrada para não perder quantidade na migração.
  for(const key of Object.keys(RAYCITY_RESOURCES)){
    const owned=Number(player.inventory?.resources?.[key]||0)+Number(player.rayCity?.storage?.resources?.[key]||0);
    if(owned>0 && !player.rayCity.collection[key]){
      player.rayCity.collection[key]={firstAt:Date.now(),found:owned};
      changed=true;
    } else if(player.rayCity.collection[key] && !Number.isFinite(Number(player.rayCity.collection[key].found))){
      player.rayCity.collection[key].found=Math.max(Number(player.rayCity.collection[key].count||0),owned,1);
      changed=true;
    }
  }
  return changed;
}
function collectionRows(player,activity=null){
  reconcileCollection(player);
  return Object.entries(RAYCITY_RESOURCES)
    .filter(([,d])=>!activity||d.activity===activity)
    .map(([key,d])=>({
      key,...d,
      discovered:Boolean(player.rayCity.collection[key]),
      found:Number(player.rayCity.collection[key]?.found||player.rayCity.collection[key]?.count||0),
      owned:Number(player.inventory?.resources?.[key]||0)+Number(player.rayCity?.storage?.resources?.[key]||0)
    }));
}

function residueDef(key){return RAYCITY_RESIDUES[key]||null;}
function maybeAddResidue(player,activity){
  const chance=Number(RESIDUE_CHANCE_PCT[activity]||0);
  if(Math.random()*100>=chance)return {rolled:false};
  const pool=Object.entries(RAYCITY_RESIDUES).filter(([,d])=>d.activity===activity);
  if(!pool.length)return {rolled:false};
  const [key,def]=pool[Math.floor(Math.random()*pool.length)];
  const qty=Math.random()<0.18?2:1;
  const carry=canCarry(player,{weightKg:def.weightKg||0},qty);
  if(!carry.ok)return {rolled:true,stored:false,key,def,qty,reason:"capacity"};
  ensureResourceState(player);
  player.inventory.residues[key]=Number(player.inventory.residues[key]||0)+qty;
  return {rolled:true,stored:true,key,def,qty};
}
function residueRows(player){
  ensureResourceState(player);
  return Object.entries(player.inventory.residues||{}).map(([key,qty])=>({key,...RAYCITY_RESIDUES[key],qty:Number(qty||0)})).filter(x=>x.name&&x.qty>0);
}

function rollRareEvent(activity){
  const list=ACTIVITY_RARE_EVENTS[activity]||[];
  let r=Math.random()*100;
  for(const e of list){if(r<e.chance)return e;r-=e.chance;}
  return null;
}
export { ensureResourceState,resourceDef,residueDef,pickResource,addResource,removeResource,discoverResource,incrementCollection,reconcileCollection,collectionRows,maybeAddResidue,residueRows,rollRareEvent,RAYCITY_RESOURCES,RAYCITY_RESIDUES };