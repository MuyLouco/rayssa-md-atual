import { ensureRpgPlayer,blockIfFrozen } from "../../../rpg/utils/guard.js";
import { RAYCITY_RESOURCES } from "../../../rpg/config/gameplay.config.js";
import { inventoryQuotes,sellResource,sellAllResources } from "../../../rpg/services/resourceSaleService.js";
import { formatRayGold } from "../../../rpg/config/raycity.config.js";
const norm=v=>String(v||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g," ").trim();
function findKey(q){const n=norm(q);return Object.entries(RAYCITY_RESOURCES).find(([k,d])=>norm(k)===n||norm(d.name)===n)?.[0]||null;}
export default {
 nome:"venderrecursos",aliases:["venderrecurso","vendercoleta"],soGrupo:true,
 executar:async(ctx)=>{
  const p=await ensureRpgPlayer(ctx);if(!p)return;if(await blockIfFrozen(ctx,p))return;
  const args=ctx.args||[];
  if(!args.length){
    const rows=inventoryQuotes(p);let out="╭━━━ 💰 𝗩𝗘𝗡𝗗𝗔 • CITY\n┃\n";
    if(!rows.length)out+="┣› Nenhum recurso disponível para venda.\n";
    for(const r of rows)out+=`┣› ${r.qty}x ${r.name} » ${formatRayGold(r.total)}${r.bonus?` • lote +${Math.round((r.mult-1)*100)}%`:""}\n`;
    out+=`┃\n┣› 💰 ${ctx.prefixo}venderrecursos <recurso> <qtd>\n`;
    out+=`┣› 📦 ${ctx.prefixo}venderrecursos tudo\n`;
    out+=`┣› 📋 ${ctx.prefixo}pedidoscity — ofertas da City\n╰━━━`;return ctx.reply(out);
  }
  if(["tudo","all"].includes(norm(args[0]))){
    const r=await sellAllResources(p,{groupId:ctx.jid});if(!r.ok)return ctx.reply("💰 VENDA • CITY\n\nVocê não tem recursos para vender.");
    return ctx.reply(`💰 VENDA CONCLUÍDA\n\nA City comprou ${r.items} recurso(s) por ${formatRayGold(r.total)}.`);
  }
  let qty=args.at(-1),name=args.join(" ");
  if(/^\d+$/.test(String(qty))){name=args.slice(0,-1).join(" ");qty=Number(qty);}else qty="all";
  const key=findKey(name);if(!key)return ctx.reply(`💰 VENDA • CITY\n\nRecurso não encontrado.\nEx.: ${ctx.prefixo}venderrecursos cobre 5`);
  const r=await sellResource(p,key,qty,{groupId:ctx.jid});
  if(!r.ok)return ctx.reply(`💰 VENDA • CITY\n\nQuantidade insuficiente desse recurso.`);
  return ctx.reply(`💰 VENDA CONCLUÍDA\n\n${r.quote.qty}x ${r.quote.name} » ${formatRayGold(r.quote.total)}${r.quote.bonus?`\n📦 Bônus de lote: +${Math.round((r.quote.mult-1)*100)}%`:""}`);
 }
};