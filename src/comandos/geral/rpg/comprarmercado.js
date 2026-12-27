import { ensureRpgPlayer,blockIfFrozen } from "../../../rpg/utils/guard.js";
import { buyListing,listMarket } from "../../../rpg/services/marketService.js";
import { resourceDef } from "../../../rpg/services/resourceService.js";
import { formatRayGold } from "../../../rpg/config/raycity.config.js";
export default {
  nome:"comprarmercado",aliases:["compraranuncio"],soGrupo:true,
  executar:async(ctx)=>{
    const p=await ensureRpgPlayer(ctx);if(!p)return;if(await blockIfFrozen(ctx,p))return;
    const idx=Number(ctx.args?.[0])-1;if(idx<0)return ctx.reply(`🤝 MERCADO\n\nUse ${ctx.prefixo}mercado.`);
    const before=await listMarket(ctx.jid),l=before[idx];if(!l)return ctx.reply("🤝 MERCADO\n\nAnúncio não encontrado.");
    const r=await buyListing(ctx.jid,p,idx);
    if(!r.ok){
      if(r.reason==="gold")return ctx.reply(`🤝 MERCADO\n\nVocê precisa de ${formatRayGold(r.price)} na carteira.`);
      if(r.reason==="capacity")return ctx.reply("🎒 MOCHILA\n\nVocê não tem espaço para esse recurso.");
      if(r.reason==="self")return ctx.reply("🤝 MERCADO\n\nVocê não pode comprar o próprio anúncio.");
      return ctx.reply("🤝 MERCADO\n\nEsse anúncio não está mais disponível.");
    }
    return ctx.reply(`🤝 COMPRA CONCLUÍDA\n\n${l.qty}x ${resourceDef(l.key)?.name||l.key}\n💰 ${formatRayGold(l.price)}`);
  }
};