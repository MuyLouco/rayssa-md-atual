import { ensureRpgPlayer, blockIfFrozen } from "../../../rpg/utils/guard.js";
import { startFreeRest, activeRest, getCondition } from "../../../rpg/services/rayCityFatigueService.js";

function mins(ms){return Math.max(1,Math.ceil(ms/60000));}
export default {
  nome:"descansar",aliases:["descanso"],soGrupo:true,
  executar:async(ctx)=>{
    const p=await ensureRpgPlayer(ctx);if(!p)return;if(await blockIfFrozen(ctx,p))return;
    const active=activeRest(p);
    if(active.active)return ctx.reply(`😴 DESCANSO\n\nVocê já está descansando.\n⏳ Falta cerca de ${mins(active.remainingMs)} min.`);
    const r=await startFreeRest(p);
    if(!r.ok&&r.reason==="full")return ctx.reply("⚡ DESCANSO\n\nSua energia já está cheia.");
    if(!r.ok)return ctx.reply("😴 DESCANSO\n\nVocê já está descansando.");
    return ctx.reply(`😴 DESCANSO INICIADO\n\nVocê vai descansar por ${r.minutes} minutos.\n⚡ Ao terminar: +${r.recovery}% de energia.\n\nDurante esse tempo você não pode trabalhar, minerar, pescar, lenhar, explorar ou roubar.`);
  }
};