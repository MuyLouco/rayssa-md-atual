import { ensureRpgPlayer,blockIfFrozen } from "../../../rpg/utils/guard.js";
import { findStackable,withdrawStored } from "../../../rpg/services/propertyService.js";
export default {
  nome:"retirar",aliases:[],soGrupo:true,
  executar:async(ctx)=>{
    const p=await ensureRpgPlayer(ctx);if(!p)return;if(await blockIfFrozen(ctx,p))return;
    const args=[...(ctx.args||[])];let qty=1;
    if(/^\d+$/.test(String(args.at(-1)||""))&&args.length>1)qty=Number(args.pop());
    const stack=findStackable(args.join(" "));if(!stack)return ctx.reply("RETIRAR\n\nNão encontrei esse item ou recurso.");
    const r=await withdrawStored(p,stack,qty);if(!r.ok){
      if(r.reason==="property")return ctx.reply("📦 DEPÓSITO\n\nVocê ainda não possui imóvel.");
      if(r.reason==="capacity")return ctx.reply(`📦 DEPÓSITO\n\nNão há espaço suficiente.`);
      if(r.reason==="qty")return ctx.reply(`📦 DEPÓSITO\n\nVocê possui apenas ${r.have||0}.`);
      if(r.reason==="backpack")return ctx.reply(`🎒 MOCHILA\n\nNão há espaço para retirar essa quantidade.`);
      return ctx.reply("📦 DEPÓSITO\n\nNão foi possível concluir.");
    }
    return ctx.reply(`📦 RETIRAR\n\n${qty}x ${stack.def.name}.`);
  }
};