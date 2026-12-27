import { ensureRpgPlayer } from "../../../rpg/utils/guard.js";
import { cancelListing } from "../../../rpg/services/marketService.js";
export default {
  nome:"cancelarmercado",aliases:["cancelaranuncio"],soGrupo:true,
  executar:async(ctx)=>{
    const p=await ensureRpgPlayer(ctx);if(!p)return;const idx=Number(ctx.args?.[0])-1;
    const r=await cancelListing(ctx.jid,p,idx);
    if(!r.ok)return ctx.reply("🤝 MERCADO\n\nNão encontrei um anúncio seu nesse número.");
    return ctx.reply("🤝 MERCADO\n\nAnúncio cancelado e recurso devolvido.");
  }
};