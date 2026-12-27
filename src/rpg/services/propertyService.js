import { PROPERTIES, RAYCITY_RESOURCES } from "../config/gameplay.config.js";
import { RAYCITY_FOODS } from "../config/raycity.config.js";
import { removeGold } from "./financeService.js";
import { saveData } from "./persistenceService.js";
import { canCarry } from "./rayCityInventoryService.js";
import { getToolItem,repairEquippedReference } from "./toolService.js";

const NORM=v=>String(v||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g," ").trim();
const FOOD_MAP=new Map(RAYCITY_FOODS.map(x=>[x.key,x]));

function ensurePropertyState(player){
  player.rayCity ||= {};
  player.rayCity.property ||= {key:null,purchasedAt:null};
  player.rayCity.storage ||= {items:{},resources:{},tools:[]};
  player.rayCity.storage.items ||= {};
  player.rayCity.storage.resources ||= {};
  if(!Array.isArray(player.rayCity.storage.tools))player.rayCity.storage.tools=[];
  return player.rayCity;
}
function currentProperty(player){
  ensurePropertyState(player);
  return PROPERTIES.find(x=>x.key===player.rayCity.property.key)||null;
}
function propertyByQuery(q){
  const raw=NORM(q);
  if(/^\d+$/.test(raw))return PROPERTIES[Number(raw)-1]||null;
  return PROPERTIES.find(x=>NORM(x.key)===raw||NORM(x.name)===raw||NORM(x.name).includes(raw))||null;
}
function storageWeight(player){
  const s=ensurePropertyState(player).storage;let weight=0;
  for(const [k,q] of Object.entries(s.items||{}))weight+=Number(FOOD_MAP.get(k)?.weightKg||0)*Number(q||0);
  for(const [k,q] of Object.entries(s.resources||{}))weight+=Number(RAYCITY_RESOURCES[k]?.weightKg||0)*Number(q||0);
  for(const row of (s.tools||[])){
    const d=getToolItem(row.type,row.tool?.tier);weight+=Number(d?.weightKg||0);
  }
  return Math.round(weight*10)/10;
}
function storageCapacity(player){ return currentProperty(player)?.storageKg||0; }
function findStackable(query){
  const n=NORM(query);
  const food=RAYCITY_FOODS.find(x=>[x.key,x.name,...(x.aliases||[])].map(NORM).includes(n));
  if(food)return {kind:"items",key:food.key,def:food};
  const res=Object.entries(RAYCITY_RESOURCES).find(([k,d])=>NORM(k)===n||NORM(d.name)===n);
  return res?{kind:"resources",key:res[0],def:res[1]}:null;
}
async function buyProperty(player,property,{groupId}={}){
  ensurePropertyState(player);
  const level=Number(player.progression?.level||1);
  if(level<property.level)return {ok:false,reason:"level",level:property.level};
  const current=currentProperty(player);
  const ci=current?PROPERTIES.findIndex(x=>x.key===current.key):-1;
  const ni=PROPERTIES.findIndex(x=>x.key===property.key);
  if(ni<=ci)return {ok:false,reason:"lower"};
  // Crédito parcial do imóvel anterior: progresso sem permitir revenda lucrativa.
  const credit=current?Math.floor(current.price*.35):0;
  const cost=Math.max(1,property.price-credit);
  const paid=await removeGold(null,player,cost,{reason:"imovel",category:"property",groupId,save:false});
  if(!paid.ok)return {ok:false,reason:"gold",cost,credit};
  player.rayCity.property={key:property.key,purchasedAt:Date.now()};
  await saveData({critical:true});
  return {ok:true,cost,credit,property};
}
async function store(player,stack,qty){
  ensurePropertyState(player);
  const prop=currentProperty(player);if(!prop)return {ok:false,reason:"property"};
  qty=Math.max(1,Math.floor(Number(qty)||1));
  const source=stack.kind==="items"?player.inventory?.rayItems:player.inventory?.resources;
  const have=Number(source?.[stack.key]||0);if(have<qty)return {ok:false,reason:"qty",have};
  const after=storageWeight(player)+Number(stack.def.weightKg||0)*qty;
  if(after>prop.storageKg)return {ok:false,reason:"capacity",weight:after,capacity:prop.storageKg};
  source[stack.key]=have-qty;if(source[stack.key]<=0)delete source[stack.key];
  const dest=player.rayCity.storage[stack.kind];
  dest[stack.key]=Number(dest[stack.key]||0)+qty;
  await saveData({critical:true});return {ok:true};
}
async function withdrawStored(player,stack,qty){
  ensurePropertyState(player);qty=Math.max(1,Math.floor(Number(qty)||1));
  const src=player.rayCity.storage[stack.kind],have=Number(src?.[stack.key]||0);
  if(have<qty)return {ok:false,reason:"qty",have};
  const carry=canCarry(player,{weightKg:Number(stack.def.weightKg||0)},qty);
  if(!carry.ok)return {ok:false,reason:"backpack",carry};
  src[stack.key]=have-qty;if(src[stack.key]<=0)delete src[stack.key];
  player.inventory ||= {}; const destKey=stack.kind==="items"?"rayItems":"resources";
  player.inventory[destKey] ||= {};
  player.inventory[destKey][stack.key]=Number(player.inventory[destKey][stack.key]||0)+qty;
  await saveData({critical:true});return {ok:true};
}
function storageRows(player){
  const s=ensurePropertyState(player).storage,out=[];
  for(const [k,q] of Object.entries(s.items||{})){const d=FOOD_MAP.get(k);if(d&&q)out.push({kind:"items",key:k,name:d.name,qty:q});}
  for(const [k,q] of Object.entries(s.resources||{})){const d=RAYCITY_RESOURCES[k];if(d&&q)out.push({kind:"resources",key:k,name:d.name,qty:q});}
  for(const row of (s.tools||[])){
    const d=getToolItem(row.type,row.tool?.tier);if(d)out.push({kind:"tool",key:row.tool.id,name:d.name,qty:1});
  }
  return out;
}
async function storeTool(player,type,toolId){
  ensurePropertyState(player);const prop=currentProperty(player);if(!prop)return {ok:false,reason:"property"};
  const list=player.tools?.[type];if(!Array.isArray(list))return {ok:false,reason:"notFound"};
  const idx=list.findIndex(x=>x.id===toolId);if(idx<0)return {ok:false,reason:"notFound"};
  const tool=list[idx],d=getToolItem(type,tool.tier);if(!d)return {ok:false,reason:"notFound"};
  const after=storageWeight(player)+Number(d.weightKg||0);if(after>prop.storageKg)return {ok:false,reason:"capacity"};
  list.splice(idx,1);
  player.rayCity.storage.tools.push({type,tool});
  repairEquippedReference(player,type);
  await saveData({critical:true});return {ok:true,name:d.name};
}
async function withdrawTool(player,index){
  ensurePropertyState(player);const row=player.rayCity.storage.tools[index];if(!row)return {ok:false,reason:"notFound"};
  const d=getToolItem(row.type,row.tool?.tier);if(!d)return {ok:false,reason:"notFound"};
  const carry=canCarry(player,{weightKg:Number(d.weightKg||0)},1);if(!carry.ok)return {ok:false,reason:"backpack"};
  player.tools ||= {};player.tools[row.type] ||= [];
  player.tools[row.type].push(row.tool);player.rayCity.storage.tools.splice(index,1);
  repairEquippedReference(player,row.type);
  await saveData({critical:true});return {ok:true,name:d.name};
}
export {ensurePropertyState,currentProperty,propertyByQuery,storageWeight,storageCapacity,findStackable,buyProperty,store,withdrawStored,storageRows,storeTool,withdrawTool,PROPERTIES};