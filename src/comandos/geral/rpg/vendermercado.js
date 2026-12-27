import { ensureRpgPlayer,blockIfFrozen } from "../../../rpg/utils/guard.js";
import { createListing } from "../../../rpg/services/marketService.js";
import { RAYCITY_RESOURCES } from "../../../rpg/config/gameplay.config.js";
import { formatRayGold } from "../../../rpg/config/raycity.config.js";
const norm=v=>String(v||"").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").trim();
export default {
  nome:"vendermercado",aliases:["anunciar"],soGrupo:true,
  executar:async(ctx)=>{
    const p=await ensureRpgPlayer(ctx);if(!p)return;if(await blockIfFrozen(ctx,p))return;
    const a=[...(ctx.args||[])];if(a.length<3)return ctx.reply(`🤝 MERCADO\n\nUse ${ctx.prefixo}vendermercado <recurso> <qtd> <preço>.`);
    const price=Number(a.pop()),qty=Number(a.pop()),q=norm(a.join(" "));
    const found=Object.entries(RAYCITY_RESOURCES).find(([k,d])=>norm(k)===q||norm(d.name)===q);
    if(!found)return ctx.reply("🤝 MERCADO\n\nRecurso não encontrado.");
    const r=await createListing(ctx.jid,p,found[0],qty,price);
    if(!r.ok){
      if(r.reason==="qty")return ctx.reply("🤝 MERCADO\n\nVocê não possui essa quantidade.");
      if(r.reason==="price")return ctx.reply(`🤝 MERCADO\n\nPara evitar transferência disfarçada, esse lote aceita preço entre ${formatRayGold(r.min)} e ${formatRayGold(r.max)}.`);
      return ctx.reply("🤝 MERCADO\n\nNão foi possível criar o anúncio.");
    }
    return ctx.reply(`🤝 ANÚNCIO PUBLICADO\n\n${qty}x ${found[1].name} • ${formatRayGold(price)}`);
  }
};