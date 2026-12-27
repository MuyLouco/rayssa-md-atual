import { ensureRpgPlayer, blockIfFrozen } from "../../../rpg/utils/guard.js";
import { HOTEL_PLANS, hotelPlan, startHotel, activeRest } from "../../../rpg/services/rayCityFatigueService.js";
import { formatRayGold } from "../../../rpg/config/raycity.config.js";

function mins(ms){return Math.max(1,Math.ceil(ms/60000));}
export default {
  nome:"hotel",aliases:["hospedar","hospedagem"],soGrupo:true,
  executar:async(ctx)=>{
    const p=await ensureRpgPlayer(ctx);if(!p)return;if(await blockIfFrozen(ctx,p))return;
    const active=activeRest(p);
    if(active.active)return ctx.reply(`🏨 HOTEL\n\nVocê já está descansando.\n⏳ Falta cerca de ${mins(active.remainingMs)} min.`);
    const arg=(ctx.args||[]).join(" ").trim();
    if(!arg){
      let out="╭━━━ 🏨 𝗛𝗢𝗧𝗘𝗟 • 𝗥𝗔𝗬 𝗖𝗜𝗧𝗬\n┃\n";
      HOTEL_PLANS.forEach((x,i)=>{
        const bonus=x.effect?` • energia -${x.effect.reductionPct}% por ${x.effect.minutes} min`:"";
        out+=`┣› ${i+1}. ${x.name}\n┃  ${formatRayGold(x.price)} • ${x.minutes} min • +${x.recovery}% ⚡${bonus}\n`;
      });
      out+=`┃\n┣› Ex.: ${ctx.prefixo}hotel 2\n╰━━━`;
      return ctx.reply(out);
    }
    const plan=hotelPlan(arg);
    if(!plan)return ctx.reply(`🏨 HOTEL\n\nUse ${ctx.prefixo}hotel para ver os quartos.`);
    const r=await startHotel(p,plan,{groupId:ctx.jid});
    if(!r.ok&&r.reason==="gold")return ctx.reply(`🏨 HOTEL\n\nVocê precisa de ${formatRayGold(r.price)} na carteira.`);
    if(!r.ok&&r.reason==="full")return ctx.reply("⚡ HOTEL\n\nSua energia já está cheia. Não vale gastar Gold agora.");
    if(!r.ok)return ctx.reply("🏨 HOTEL\n\nVocê já está descansando.");
    let bonus=plan.effect?`\n✨ Depois, sua energia vai gastar ${plan.effect.reductionPct}% mais devagar por ${plan.effect.minutes} min.`:"";
    return ctx.reply(`🏨 HOSPEDAGEM INICIADA\n\n🛏️ ${plan.name}\n💰 ${formatRayGold(plan.price)}\n⏳ ${plan.minutes} min\n⚡ +${plan.recovery}% de energia${bonus}\n\nEnquanto estiver hospedado, você fica fora das atividades.`);
  }
};