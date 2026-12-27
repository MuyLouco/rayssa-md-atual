import { ensureRpgPlayer } from "../../../rpg/utils/guard.js";
import { evaluateAchievements,achievementRows } from "../../../rpg/services/achievementService.js";
export default {
  nome:"conquistas",aliases:["conquista","achievements"],soGrupo:true,
  executar:async(ctx)=>{
    const p=await ensureRpgPlayer(ctx);if(!p)return;
    const novas=await evaluateAchievements(p),rows=achievementRows(p);
    let out="╭━━━ 🏆 𝗖𝗢𝗡𝗤𝗨𝗜𝗦𝗧𝗔𝗦\n┃\n";
    rows.forEach(r=>out+=`┣› ${r.unlocked?"✅":"🔒"} ${r.name}\n┃  ${r.desc}${r.unlocked&&r.title?` • 🎖️ ${r.title}`:""}\n`);
    if(novas.length)out+=`┃\n┣› 🆕 ${novas.length} conquista(s) liberada(s) agora.\n`;
    out+=`┃\n┣› Títulos: ${ctx.prefixo}titulos\n╰━━━`;return ctx.reply(out);
  }
};