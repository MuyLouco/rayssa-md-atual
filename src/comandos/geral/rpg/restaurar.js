import { ensureRpgPlayer, blockIfFrozen } from "../../../rpg/utils/guard.js";
import { listPlayerTools, findPlayerTool } from "../../../rpg/services/workshopViewService.js";
import { getRestoreCost, restoreTool } from "../../../rpg/services/workshopService.js";
import { formatRayGold } from "../../../rpg/config/raycity.config.js";

export default {
  nome:"restaurar",aliases:["restaurarferramenta"],soGrupo:true,
  executar:async(ctx)=>{
    const p=await ensureRpgPlayer(ctx);if(!p)return;if(await blockIfFrozen(ctx,p))return;
    const rows=listPlayerTools(p).filter(r=>!r.crime&&r.maxCondition<100);
    if(!rows.length)return ctx.reply("♻️ RESTAURAÇÃO\n\nNenhuma ferramenta precisa de restauração.");
    if(!ctx.args?.length){
      let out="╭━━━ ♻️ 𝗥𝗘𝗦𝗧𝗔𝗨𝗥𝗔𝗥\n┃\n";
      rows.forEach((r,i)=>out+=`┣› ${i+1}. ${r.name}\n┃  Condição máxima: ${Math.round(r.maxCondition)}% • ${formatRayGold(getRestoreCost(r.tool,r.type))}\n┃\n`);
      out+=`┣› Use ${ctx.prefixo}restaurar 1\n╰━━━`;return ctx.reply(out);
    }
    const raw=ctx.args.join(" ");let chosen=/^\d+$/.test(raw)?rows[Number(raw)-1]:findPlayerTool(p,ctx.args,{filter:r=>!r.crime&&r.maxCondition<100}).chosen;
    if(!chosen)return ctx.reply("♻️ RESTAURAÇÃO\n\nNão encontrei essa ferramenta.");
    const r=await restoreTool(p,chosen.type,chosen.tool.id,{groupId:ctx.jid});
    if(!r.ok){
      if(r.reason==="gold")return ctx.reply(`♻️ RESTAURAÇÃO\n\nVocê precisa de ${formatRayGold(r.cost)}.`);
      return ctx.reply("♻️ RESTAURAÇÃO\n\nNão foi possível restaurar essa ferramenta.");
    }
    return ctx.reply(`♻️ RESTAURAÇÃO CONCLUÍDA\n\n${r.name}\n🔋 Condição máxima: ${Math.round(r.before)}% → ${Math.round(r.after)}%\n💰 ${formatRayGold(r.cost)}`);
  }
};