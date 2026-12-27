import { getOrCreateGroup } from "./groupService.js";
import { getPlayer } from "./playerService.js";
import { removeGold,addGold } from "./financeService.js";
import { removeResource,addResource,resourceDef } from "./resourceService.js";
import { MARKET_FEE_PCT,MARKET_MIN_PRICE_MULT,MARKET_MAX_PRICE_MULT } from "../config/gameplay.config.js";
import { saveData } from "./persistenceService.js";

function ensureMarket(group){
  group.rayCity ||= {};
  group.rayCity.market ||= [];
  if(!Array.isArray(group.rayCity.market))group.rayCity.market=[];
  return group.rayCity.market;
}
async function listMarket(groupId){
  const g=await getOrCreateGroup(groupId);return ensureMarket(g);
}
async function createListing(groupId,seller,key,qty,price){
  const def=resourceDef(key);if(!def)return {ok:false,reason:"resource"};
  qty=Math.max(1,Math.floor(Number(qty)||0));price=Math.max(1,Math.floor(Number(price)||0));
  const fair=def.baseValue*qty,min=Math.floor(fair*MARKET_MIN_PRICE_MULT),max=Math.ceil(fair*MARKET_MAX_PRICE_MULT);
  if(price<min||price>max)return {ok:false,reason:"price",min,max};
  if(!removeResource(seller,key,qty))return {ok:false,reason:"qty"};
  const g=await getOrCreateGroup(groupId),market=ensureMarket(g);
  market.push({id:`mkt_${Date.now()}_${Math.random().toString(36).slice(2,7)}`,sellerId:seller.id,key,qty,price,createdAt:Date.now()});
  await saveData({critical:true});return {ok:true};
}
async function buyListing(groupId,buyer,index){
  const g=await getOrCreateGroup(groupId),market=ensureMarket(g),listing=market[index];
  if(!listing)return {ok:false,reason:"notFound"};
  if(listing.sellerId===buyer.id)return {ok:false,reason:"self"};
  const seller=await getPlayer(groupId,listing.sellerId);
  if(!seller){market.splice(index,1);await saveData({critical:true});return {ok:false,reason:"seller"};
  }
  const paid=await removeGold(null,buyer,listing.price,{reason:"mercado_compra",category:"market",groupId,save:false});
  if(!paid.ok)return {ok:false,reason:"gold",price:listing.price};
  const stored=addResource(buyer,listing.key,listing.qty);
  if(!stored.ok){
    // rollback carteira
    await addGold(null,buyer,listing.price,{reason:"mercado_rollback",category:"market",groupId,save:false});
    return {ok:false,reason:"capacity"};
  }
  const fee=Math.floor(listing.price*MARKET_FEE_PCT/100),net=listing.price-fee;
  await addGold(null,seller,net,{reason:"mercado_venda",category:"market",groupId,save:false});
  market.splice(index,1);await saveData({critical:true});
  return {ok:true,listing,fee,net};
}
async function cancelListing(groupId,seller,index){
  const g=await getOrCreateGroup(groupId),market=ensureMarket(g),listing=market[index];
  if(!listing)return {ok:false,reason:"notFound"};
  if(listing.sellerId!==seller.id)return {ok:false,reason:"owner"};
  seller.inventory ||= {}; seller.inventory.resources ||= {};
  seller.inventory.resources[listing.key]=Number(seller.inventory.resources[listing.key]||0)+listing.qty;
  market.splice(index,1);await saveData({critical:true});return {ok:true,listing};
}
export {ensureMarket,listMarket,createListing,buyListing,cancelListing};