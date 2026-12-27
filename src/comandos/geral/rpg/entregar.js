import { ensureRpgPlayer,blockIfFrozen } from "../../../rpg/utils/guard.js";
import { deliverOrder } from "../../../rpg/services/orderService.js";
import { resourceDef } from "../../../rpg/services/resourceService.js";
import { formatRayGold } from "../../../rpg/config/raycity.config.js";
export default {
  nome:"entregar",aliases:["entregarpedido"],soGrupo:true,
  executar:async(ctx)=>{
    const p=await ensureRpgPlayer(ctx);if(!p)return;if(await blockIfFrozen(ctx,p))return;
    const idx=Number(ctx.args?.[0])-1;const r=await deliverOrder(p,idx,{groupId:ctx.jid});
    if(!r.ok){
      if(r.reason==="qty")return ctx.reply(`📋 PEDIDO\n\nVocê ainda não possui os ${r.qty} recursos necessários.`);
      if(r.reason==="done")return ctx.reply("📋 PEDIDO\n\nEsse pedido já foi entregue.");
      return ctx.reply(`📋 PEDIDO\n\nUse ${ctx.prefixo}pedidoscity para ver a lista.`);
    }
    return ctx.reply(`📋 PEDIDO ENTREGUE\n\n${r.item.qty}x ${resourceDef(r.item.key)?.name||r.item.key}\n💰 ${formatRayGold(r.item.reward)}`);
  }
};