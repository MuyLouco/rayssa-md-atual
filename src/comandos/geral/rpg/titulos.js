import { ensureRpgPlayer } from "../../../rpg/utils/guard.js";
import { ensureAchievementState,evaluateAchievements } from "../../../rpg/services/achievementService.js";
export default {
  nome:"titulos",aliases:["títulos"],soGrupo:true,
  executar:async(ctx)=>{
    const p=await ensureRpgPlayer(ctx);if(!p)return;await evaluateAchievements(p);
    const s=ensureAchievementState(p);
    if(!s.titles.length)return ctx.reply(`🎖️ TÍTULOS\n\nVocê ainda não desbloqueou títulos.\nUse ${ctx.prefixo}conquistas.`);
    let out="╭━━━ 🎖️ 𝗧𝗜́𝗧𝗨𝗟𝗢𝗦\n┃\n";
    s.titles.forEach((x,i)=>out+=`┣› ${i+1}. ${x}${s.activeTitle===x?" • ✅":""}\n`);
    out+=`┃\n┣› Usar: ${ctx.prefixo}titulo 1\n╰━━━`;return ctx.reply(out);
  }
};