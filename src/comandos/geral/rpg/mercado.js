import { ensureRpgPlayer } from "../../../rpg/utils/guard.js";
import { listMarket } from "../../../rpg/services/marketService.js";
import { resourceDef } from "../../../rpg/services/resourceService.js";
import { formatRayGold } from "../../../rpg/config/raycity.config.js";
export default {
  nome:"mercado",aliases:["mercadorpg"],soGrupo:true,
  executar:async(ctx)=>{
    const p=await ensureRpgPlayer(ctx);if(!p)return;const market=await listMarket(ctx.jid);
    let out="╭━━━ 🤝 𝗠𝗘𝗥𝗖𝗔𝗗𝗢 • 𝗥𝗔𝗬 𝗖𝗜𝗧𝗬\n┃\n";
    if(!market.length)out+="┣› Nenhum anúncio disponível.\n";
    market.slice(0,20).forEach((l,i)=>{const d=resourceDef(l.key);out+=`┣› ${i+1}. ${l.qty}x ${d?.name||l.key} • ${formatRayGold(l.price)}\n`;});
    out+=`┃\n┣› ${ctx.prefixo}vendermercado <recurso> <qtd> <preço>\n┣› ${ctx.prefixo}comprarmercado <n>\n┣› Taxa da City: 5% sobre a venda.\n╰━━━`;return ctx.reply(out);
  }
};