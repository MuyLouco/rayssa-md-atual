import { RAYCITY_RESOURCES } from "../config/gameplay.config.js";
import { ensureResourceState,removeResource } from "./resourceService.js";
import { addGold } from "./financeService.js";
import { saveData } from "./persistenceService.js";

function lotMultiplier(qty){
  const q=Math.max(1,Number(qty||1));
  if(q>=25)return 1.18;
  if(q>=15)return 1.14;
  if(q>=10)return 1.10;
  if(q>=5)return 1.06;
  return 1;
}
function unitCityValue(def){
  // Venda avulsa paga 85% do valor de referência. O bônus de lote leva
  // cargas grandes para perto do valor cheio, sem criar dinheiro duplicado.
  return Math.max(20,Math.floor(Number(def.baseValue||0)*0.85));
}
function quoteResource(key,qty){
  const d=RAYCITY_RESOURCES[key];if(!d)return null;
  const q=Math.max(1,Math.floor(Number(qty||1)));
  const base=unitCityValue(d)*q,mult=lotMultiplier(q);
  return {key,name:d.name,qty,base,mult,total:Math.floor(base*mult),bonus:Math.floor(base*(mult-1))};
}
function inventoryQuotes(player){
  ensureResourceState(player);
  return Object.entries(player.inventory.resources||{}).filter(([,q])=>Number(q)>0).map(([k,q])=>quoteResource(k,q)).filter(Boolean);
}
async function sellResource(player,key,qty,{groupId}={}){
  ensureResourceState(player);const have=Number(player.inventory.resources[key]||0);
  const q=qty==="all"?have:Math.max(0,Math.floor(Number(qty||0)));
  if(!q||q>have)return {ok:false,reason:"qty",have};
  const quote=quoteResource(key,q);if(!quote)return {ok:false,reason:"notFound"};
  if(!removeResource(player,key,q))return {ok:false,reason:"qty",have};
  await addGold(null,player,quote.total,{reason:"venda_recursos_city",category:"resources",groupId,save:false});
  await saveData({critical:true});return {ok:true,quote};
}
async function sellAllResources(player,{groupId}={}){
  const quotes=inventoryQuotes(player);if(!quotes.length)return {ok:false,reason:"empty"};
  let total=0,items=0;
  for(const q of quotes){removeResource(player,q.key,q.qty);total+=q.total;items+=q.qty;}
  await addGold(null,player,total,{reason:"venda_recursos_city",category:"resources",groupId,save:false});
  await saveData({critical:true});return {ok:true,total,items,quotes};
}
export {lotMultiplier,unitCityValue,quoteResource,inventoryQuotes,sellResource,sellAllResources};
