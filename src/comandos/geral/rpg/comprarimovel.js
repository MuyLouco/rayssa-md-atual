import { ensureRpgPlayer,blockIfFrozen } from "../../../rpg/utils/guard.js";
import { propertyByQuery,buyProperty } from "../../../rpg/services/propertyService.js";
import { formatRayGold } from "../../../rpg/config/raycity.config.js";
export default {
  nome:"comprarimovel",aliases:["comprarimóvel"],soGrupo:true,
  executar:async(ctx)=>{
    const p=await ensureRpgPlayer(ctx);if(!p)return;if(await blockIfFrozen(ctx,p))return;
    const prop=propertyByQuery(ctx.args?.join(" "));if(!prop)return ctx.reply(`🏠 IMÓVEIS\n\nUse ${ctx.prefixo}imoveis para ver as propriedades.`);
    const r=await buyProperty(p,prop,{groupId:ctx.jid});
    if(!r.ok){
      if(r.reason==="level")return ctx.reply(`🏠 IMÓVEL\n\nVocê precisa chegar ao nível ${r.level}.`);
      if(r.reason==="gold")return ctx.reply(`🏠 IMÓVEL\n\nVocê precisa de ${formatRayGold(r.cost)}.`);
      if(r.reason==="lower")return ctx.reply("🏠 IMÓVEL\n\nEsse imóvel não melhora seu patrimônio atual.");
      return ctx.reply("🏠 IMÓVEL\n\nNão foi possível concluir a compra.");
    }
    return ctx.reply(`🏠 NOVO PATRIMÔNIO\n\n${prop.name}\n📦 Depósito: ${prop.storageKg}kg\n💰 Custo: ${formatRayGold(r.cost)}${r.credit?`\n♻️ Crédito do imóvel anterior: ${formatRayGold(r.credit)}`:""}`);
  }
};