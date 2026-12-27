import { ensureRpgPlayer } from "../../../rpg/utils/guard.js";
import { ensureMissionState, missionDefinition } from "../../../rpg/services/missionService.js";
import { getBeginnerProtection } from "../../../rpg/services/crimeService.js";

function remaining(until){
  const ms=Math.max(0,Number(until||0)-Date.now());
  const min=Math.ceil(ms/60000);
  return min<=1?"menos de 1 min":`${min} min`;
}
export default {
  nome:"status",aliases:["statusrpg"],soGrupo:true,
  executar:async(ctx)=>{
    const p=await ensureRpgPlayer(ctx);if(!p)return;
    const missions=ensureMissionState(p);
    let done=0,ready=0;
    for(const t of missions.daily){
      const d=missionDefinition(t.id);if(!d)continue;
      if(t.progress>=d.goal){done++;if(!t.claimed)ready++;}
    }
    const lines=[`🎯 Missões: ${done}/${missions.daily.length} concluídas${ready?` • ${ready} recompensa(s) pronta(s)`:""}`];
    const beginner=getBeginnerProtection(p);
    if(beginner.protected) lines.push(`🛡️ Proteção inicial ativa • Nível ${beginner.level}`);
    if(Number(p.crime?.tempProtectionUntil||0)>Date.now()) lines.push(`🔐 Segurança temporária • ${remaining(p.crime.tempProtectionUntil)} restantes`);
    if(Number(p.crime?.robberyShieldUntil||0)>Date.now()) lines.push(`👀 Alerta após tentativa de roubo • ${remaining(p.crime.robberyShieldUntil)}`);
    if(lines.length===1) lines.push("✨ Nenhum efeito temporário ativo.");
    lines.push(null,`Use ${ctx.prefixo}missoes para ver os objetivos.`);
    return ctx.reply("╭━━━ 📊 𝗦𝗧𝗔𝗧𝗨𝗦 • 𝗥𝗔𝗬 𝗖𝗜𝗧𝗬\n┃\n"+lines.map(x=>x===null?"┃":`┣› ${x}`).join("\n")+"\n╰━━━");
  }
};