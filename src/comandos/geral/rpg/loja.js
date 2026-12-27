// RAY CITY — Loja por categorias. Compra por nome global ou número dentro da categoria.

import { ensureRpgPlayer, blockIfFrozen } from "../../../rpg/utils/guard.js";
import { buyTool, buyDefense, buyWeapon } from "../../../rpg/services/shopService.js";
import { DEFENSE_ITEMS, WEAPON_ITEMS } from "../../../rpg/config/shop.config.js";
import { removeGold } from "../../../rpg/services/financeService.js";
import { saveData } from "../../../rpg/services/persistenceService.js";
import { canCarry, ensureRayInventory } from "../../../rpg/services/rayCityInventoryService.js";
import { RAYCITY_SHOP_CATEGORIES, RAYCITY_BACKPACKS, formatRayGold, findRayCityCategory } from "../../../rpg/config/raycity.config.js";
import { findShopItem, getShopItemsWithPrices, itemWithPrice } from "../../../rpg/services/rayCitySettingsService.js";
import { qualityName } from "../../../rpg/services/toolService.js";

const norm = (v) => String(v||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g," ").trim();

const DEFENSE_LIST = Object.entries(DEFENSE_ITEMS).map(([key,item]) => ({ key, ...item, kind:"defense", weightKg:item.weightKg||0.4 }));
const WEAPON_LIST = Object.entries(WEAPON_ITEMS).map(([key,item]) => ({ key, ...item, kind:"weapon", weightKg:item.weightKg||1 }));
const PROTECTION_CATEGORY = { key:"protecao", aliases:["proteção","defesa","defesas"], title:"PROTEÇÃO", emoji:"🛡️", items:DEFENSE_LIST };
const WEAPON_CATEGORY = { key:"armas", aliases:["arma","armas"], title:"ARMAS", emoji:"⚔️", items:WEAPON_LIST };
const SHOP_CATEGORIES = (() => {
  const all=[...RAYCITY_SHOP_CATEGORIES,WEAPON_CATEGORY,PROTECTION_CATEGORY];
  const seen=new Set();
  return all.filter((cat)=>{
    const key=norm(cat.key);
    if(!key||seen.has(key))return false;
    if(!Array.isArray(cat.items)||cat.items.length===0)return false;
    seen.add(key);
    return true;
  });
})();
function defenseItems(){ return DEFENSE_LIST; }
function weaponItems(){ return WEAPON_LIST; }
function categories(){ return SHOP_CATEGORIES; }
function findCategory(q) {
  const n=norm(q);
  return categories().find(c => [c.key,c.title,...(c.aliases||[])].map(norm).includes(n)) || findRayCityCategory(q);
}
function categoryMenu(prefixo) {
  let out="╭━━━ 🏪 𝗟𝗢𝗝𝗔 𝗥𝗔𝗬 𝗖𝗜𝗧𝗬\n┃\n┣› Escolha uma categoria:\n┃\n";
  categories().forEach((c,i)=> { out += `┣› ${i+1}. ${c.emoji} ${c.title}\n`; });
  out += `┃\n┣› 🔎 ${prefixo}loja <categoria> — abrir categoria\n`;
  out += `┣› 🛒 ${prefixo}loja <item> — comprar pelo nome\n╰━━━`;
  return out;
}
function listCategory(cat,prefixo) {
  const items = (cat.key==="protecao" || cat.key==="armas") ? cat.items : getShopItemsWithPrices(cat.items);
  let out=`╭━━━ ${cat.emoji} 𝗟𝗢𝗝𝗔 • ${cat.title}\n┃\n`;
  items.forEach((item,i)=> {
    if(cat.key==="mochilas"){
      out += `┣› ${i+1}. ${item.name}\n`;
      out += `┃  📦 ${item.capacityKg}kg • 🔓 Nv.${item.requiredLevel||1} • ${formatRayGold(item.price)}\n`;
    } else {
      out += `┣› ${i+1}. ${item.name} » ${formatRayGold(item.price)}\n`;
    }
  });
  out += `┃\n┣› 🛒 ${prefixo}loja ${cat.key} <nº> — comprar\n`;
  out += `┣› 🔎 ${prefixo}loja — outras categorias\n╰━━━`;
  return out;
}
function resolveDefenseByName(q) {
  const n=norm(q);
  return defenseItems().find(d => [d.key,d.name].map(norm).some(x=>x===n)) || null;
}
function resolveWeaponByName(q) {
  const n=norm(q);
  return weaponItems().find(d => [d.key,d.name].map(norm).some(x=>x===n)) || null;
}
async function buyGeneric(player,item,quantity,ctx) {
  const total=item.price*quantity;
  const paid=await removeGold(null,player,total,{reason:`loja_${item.key}`,category:"shop",groupId:ctx.jid,save:false});
  if(!paid.ok) return {ok:false,total};
  const inv=ensureRayInventory(player);
  if(RAYCITY_BACKPACKS.some(b=>b.key===item.key)) inv.backpack=item.key;
  else inv.rayItems[item.key]=(inv.rayItems[item.key]||0)+quantity;
  player.stats.shopPurchases=Number(player.stats.shopPurchases||0)+quantity;
  await saveData({critical:true});
  return {ok:true,total};
}

export default {
  nome:"loja", aliases:["shop"], soGrupo:true,
  executar: async (ctx) => {
    const player=await ensureRpgPlayer(ctx); if(!player) return;
    if(await blockIfFrozen(ctx,player)) return;
    const args=[...(ctx.args||[])];
    if(!args.length) return ctx.reply(categoryMenu(ctx.prefixo));

    // Categoria pode ser nome ou número da categoria.
    let cat=null, rest=args;
    if(/^\d+$/.test(args[0])) cat=categories()[Number(args[0])-1] || null;
    else {
      const maybe=findCategory(args[0]);
      // Nome de categoria navega sozinho; com argumento, só vira categoria se o próximo for número.
      // Assim "#loja picareta ferro" continua sendo compra global por nome.
      if(maybe && (args.length===1 || /^\d+$/.test(String(args[1]||"")))) cat=maybe;
    }
    if(cat) {
      rest=args.slice(1);
      if(!rest.length) return ctx.reply(listCategory(cat,ctx.prefixo));
      const idx=Number(rest[0]);
      if(!Number.isInteger(idx) || idx<1 || idx>cat.items.length) {
        return ctx.reply(`🏪 LOJA\n\nEsse número não existe em ${cat.title}.\nUse ${ctx.prefixo}loja ${cat.key} para ver a lista.`);
      }
      const baseItem=cat.items[idx-1];
      const item=(cat.key==="protecao" || cat.key==="armas") ? baseItem : itemWithPrice(baseItem);
      const qtyRaw=Number(rest[1]);
      const quantity=(!item.type && item.kind!=="defense" && item.kind!=="weapon" && Number.isInteger(qtyRaw) && qtyRaw>0) ? Math.min(qtyRaw,99) : 1;
      return executePurchase(player,item,quantity,ctx);
    }

    // Sem categoria: nome do item é global. Último número pode ser quantidade para consumíveis.
    let query=args.join(" ");
    let quantity=1;
    const last=Number(args.at(-1));
    if(Number.isInteger(last) && last>0 && args.length>1) {
      const withoutLast=args.slice(0,-1).join(" ");
      const candidate=resolveDefenseByName(withoutLast) || resolveWeaponByName(withoutLast) || itemWithPrice(findShopItem(withoutLast));
      if(candidate && !candidate.type && candidate.kind!=="defense" && candidate.kind!=="weapon") { query=withoutLast; quantity=Math.min(last,99); }
    }
    const item=resolveDefenseByName(query) || resolveWeaponByName(query) || itemWithPrice(findShopItem(query));
    if(!item) return ctx.reply(`🏪 LOJA\n\nNão encontrei esse item.\nUse ${ctx.prefixo}loja para ver as categorias.`);
    return executePurchase(player,item,quantity,ctx);
  }
};

async function executePurchase(player,item,quantity,ctx) {
  if(item.kind==="weapon") {
    const carry=canCarry(player,item,1);
    if(!carry.ok) return ctx.reply(`🎒 MOCHILA CHEIA\n\n${item.name} não cabe na mochila.`);
    const r=await buyWeapon(player,item.key,{groupId:ctx.jid});
    if(!r.ok) return ctx.reply(`🏪 LOJA\n\nVocê precisa de ${formatRayGold(r.price||item.price)}.`);
    return ctx.reply(`⚔️ ARMAS\n\nVocê comprou ${item.name} por ${formatRayGold(item.price)}.`);
  }
  if(item.kind==="defense") {
    const carry=canCarry(player,item,1);
    if(!carry.ok) return ctx.reply(`🎒 MOCHILA CHEIA\n\n${item.name} não cabe na mochila.`);
    const r=await buyDefense(player,item.key,{groupId:ctx.jid});
    if(!r.ok) {
      if(r.reason==="alreadyOwned") return ctx.reply(`🛡️ PROTEÇÃO\n\nVocê já possui ${item.name}.`);
      return ctx.reply(`🏪 LOJA\n\nVocê precisa de ${formatRayGold(r.price||item.price)}.`);
    }
    return ctx.reply(`🏪 LOJA\n\nVocê comprou ${item.name} por ${formatRayGold(item.price)}.`);
  }
  if(item.type && item.tier) {
    const carry=canCarry(player,item,1);
    if(!carry.ok) return ctx.reply(`🎒 MOCHILA CHEIA\n\n${item.name} não cabe.\nPeso: ${carry.weight.toFixed(1)}kg / ${carry.capacityKg}kg.`);
    const r=await buyTool(player,item.type,item.tier,{groupId:ctx.jid});
    if(!r.ok) return ctx.reply(`🏪 LOJA\n\nVocê precisa de ${formatRayGold(r.price||item.price)} para comprar ${item.name}.`);
    return ctx.reply(`🏪 LOJA\n\nVocê comprou ${item.name}\n⭐ Qualidade: ${qualityName(r.tool)}\n💰 ${formatRayGold(r.price)}`);
  }
  const backpackItem=RAYCITY_BACKPACKS.find(b=>b.key===item.key);
  if(backpackItem) {
    const currentKey=player.inventory?.backpack||"inicial";
    const current=RAYCITY_BACKPACKS.find(b=>b.key===currentKey)||RAYCITY_BACKPACKS[0];
    if((player.progression?.level||1) < (backpackItem.requiredLevel||1))
      return ctx.reply(`🎒 MOCHILA\n\nVocê precisa chegar ao nível ${backpackItem.requiredLevel} para comprar ${backpackItem.name}.`);
    if(current.key===backpackItem.key)
      return ctx.reply(`🎒 MOCHILA\n\nVocê já está usando ${backpackItem.name}.`);
    if((current.capacityKg||0) >= (backpackItem.capacityKg||0))
      return ctx.reply(`🎒 MOCHILA\n\nEssa mochila não melhora sua capacidade atual.`);
  } else {
    const carry=canCarry(player,item,quantity);
    if(!carry.ok) return ctx.reply(`🎒 MOCHILA CHEIA\n\n${quantity}x ${item.name} não cabe.\nPeso: ${carry.weight.toFixed(1)}kg / ${carry.capacityKg}kg.`);
  }
  const r=await buyGeneric(player,item,quantity,ctx);
  if(!r.ok) return ctx.reply(`🏪 LOJA\n\nVocê precisa de ${formatRayGold(r.total)}.`);
  if(backpackItem) return ctx.reply(`🎒 MOCHILA ATUALIZADA\n\nVocê comprou ${backpackItem.name}.\n📦 Capacidade: ${backpackItem.capacityKg}kg\n💰 ${formatRayGold(r.total)}`);
  return ctx.reply(`🏪 LOJA\n\nVocê comprou ${quantity>1?`${quantity}x `:""}${item.name}\npor ${formatRayGold(r.total)}.`);
}
