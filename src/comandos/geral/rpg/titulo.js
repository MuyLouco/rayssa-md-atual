import { ensureRpgPlayer } from "../../../rpg/utils/guard.js";
import { setTitle,evaluateAchievements } from "../../../rpg/services/achievementService.js";
export default {
  nome:"titulo",aliases:["título"],soGrupo:true,
  executar:async(ctx)=>{
    const p=await ensureRpgPlayer(ctx);if(!p)return;await evaluateAchievements(p);
    const t=await setTitle(p,ctx.args?.join(" "));if(!t)return ctx.reply(`🎖️ TÍTULO\n\nUse ${ctx.prefixo}titulos para ver os disponíveis.`);
    return ctx.reply(`🎖️ TÍTULO EQUIPADO\n\n${t}`);
  }
};