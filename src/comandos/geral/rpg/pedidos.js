import { ensureRpgPlayer } from "../../../rpg/utils/guard.js";
import { ensureOrders } from "../../../rpg/services/orderService.js";
import { resourceDef } from "../../../rpg/services/resourceService.js";
import { formatRayGold } from "../../../rpg/config/raycity.config.js";
import { saveData } from "../../../rpg/services/persistenceService.js";
export default {
  nome:"pedidoscity",aliases:["pedidosrpg","contratos"],soGrupo:true,
  executar:async(ctx)=>{
    const p=await ensureRpgPlayer(ctx);if(!p)return;const o=ensureOrders(p);await saveData({critical:true});
    let out="╭━━━ 📋 𝗣𝗘𝗗𝗜𝗗𝗢𝗦 𝗗𝗔 𝗖𝗜𝗗𝗔𝗗𝗘\n┃\n";
    o.items.forEach((x,i)=>out+=`┣› ${i+1}. ${x.done?"✅":"📦"} ${x.qty}x ${resourceDef(x.key)?.name||x.key}\n┃  Recompensa: ${formatRayGold(x.reward)}\n`);
    out+=`┃\n┣› Entregar: ${ctx.prefixo}entregar 1\n┣› Novos pedidos chegam no próximo dia.\n╰━━━`;return ctx.reply(out);
  }
};