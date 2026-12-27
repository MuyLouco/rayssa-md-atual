import { ensureRpgPlayer, blockIfFrozen } from "../../../rpg/utils/guard.js";
import { claimInvestment } from "../../../rpg/services/investmentService.js";
import { formatRayGold } from "../../../rpg/config/raycity.config.js";
export default {
  nome:"resgatarinvestimento",aliases:["resgatarinv"],soGrupo:true,
  executar:async(ctx)=>{
    const p=await ensureRpgPlayer(ctx);if(!p)return;if(await blockIfFrozen(ctx,p))return;
    const which=ctx.args?.[0];
    if(!which)return ctx.reply(`📈 RESGATE\n\nUse ${ctx.prefixo}investimentos para ver suas aplicações.`);
    const r=await claimInvestment(p,which);
    if(!r.ok){
      if(r.reason==="notReady")return ctx.reply("⏳ INVESTIMENTO\n\nEssa aplicação ainda não venceu.");
      return ctx.reply("📈 INVESTIMENTO\n\nNão encontrei essa aplicação.");
    }
    return ctx.reply(`🟢 INVESTIMENTO RESGATADO\n\n🏦 ${r.investment.planName}\n💰 Retorno: ${formatRayGold(r.total)}\n📈 Lucro: ${formatRayGold(r.profit)}\n\nO valor voltou para seu banco.`);
  }
};