import { ensureRpgPlayer, blockIfFrozen } from "../../../rpg/utils/guard.js";
import { INVESTMENT_PLANS, getInvestmentPlan, invest } from "../../../rpg/services/investmentService.js";
import { formatRayGold } from "../../../rpg/config/raycity.config.js";
export default {
  nome:"investir",aliases:["investimento"],soGrupo:true,
  executar:async(ctx)=>{
    const p=await ensureRpgPlayer(ctx);if(!p)return;if(await blockIfFrozen(ctx,p))return;
    const args=[...(ctx.args||[])];
    if(!args.length){
      let out="╭━━━ 📈 𝗜𝗡𝗩𝗘𝗦𝗧𝗜𝗥\n┃\n";
      INVESTMENT_PLANS.forEach((x,i)=>{
        const lock=(p.progression?.level||1)<x.level?` 🔒 Nv.${x.level}`:"";
        out+=`┣› ${i+1}. ${x.name}${lock}\n┃  ${x.hours}h • +${x.yieldPct}% • ${formatRayGold(x.min)} a ${formatRayGold(x.max)}\n`;
      });
      out+=`┃\n┣› Ex.: ${ctx.prefixo}investir 2 50000\n╰━━━`;
      return ctx.reply(out);
    }
    const plan=getInvestmentPlan(args[0]);
    const amount=parseInt(String(args.find((a,i)=>i>0 && /^\d/.test(String(a)))||"").replace(/\D/g,""),10);
    if(!plan||!amount)return ctx.reply(`📈 INVESTIR\n\nUse ${ctx.prefixo}investir para ver os planos.`);
    const r=await invest(p,plan,amount);
    if(!r.ok){
      if(r.reason==="level")return ctx.reply(`🔒 INVESTIMENTO\n\nVocê precisa chegar ao nível ${r.level} para usar ${plan.name}.`);
      if(r.reason==="active")return ctx.reply(`📈 INVESTIMENTO\n\nVocê já possui uma aplicação ativa em ${plan.name}.`);
      if(r.reason==="range")return ctx.reply(`📈 INVESTIMENTO\n\nEsse plano aceita entre ${formatRayGold(r.min)} e ${formatRayGold(r.max)}.`);
      if(r.reason==="bank")return ctx.reply("🏦 INVESTIMENTO\n\nVocê não tem saldo bancário suficiente.");
      return ctx.reply("📈 INVESTIMENTO\n\nNão foi possível aplicar agora.");
    }
    return ctx.reply(`📈 INVESTIMENTO REALIZADO\n\n🏦 ${plan.name}\n💰 Aplicado: ${formatRayGold(amount)}\n⏳ Prazo: ${plan.hours}h\n📊 Rendimento: +${plan.yieldPct}%\n\nO Gold fica preso até o vencimento.`);
  }
};