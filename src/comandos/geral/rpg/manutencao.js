import { ensureRpgPlayer, blockIfFrozen } from "../../../rpg/utils/guard.js";
import { listPlayerTools, findPlayerTool } from "../../../rpg/services/workshopViewService.js";
import { getMaintenanceCost, maintainTool } from "../../../rpg/services/workshopService.js";
import { formatRayGold } from "../../../rpg/config/raycity.config.js";

export default {
  nome:"manutencao",aliases:["manutenção","manutencaoferramenta"],soGrupo:true,
  executar:async(ctx)=>{
    const p=await ensureRpgPlayer(ctx);if(!p)return;if(await blockIfFrozen(ctx,p))return;
    const rows=listPlayerTools(p).filter(r=>!r.crime&&r.condition>=30);
    if(!rows.length)return ctx.reply("🧰 MANUTENÇÃO\n\nNenhuma ferramenta está em condição adequada para manutenção preventiva.");
    if(!ctx.args?.length){
      let out="╭━━━ 🧰 𝗠𝗔𝗡𝗨𝗧𝗘𝗡𝗖̧𝗔̃𝗢\n┃\n";
      rows.forEach((r,i)=>out+=`┣› ${i+1}. ${r.name} • ${Math.round(r.condition)}%\n┃  ${formatRayGold(getMaintenanceCost(r.tool,r.type))}\n┃\n`);
      out+=`┣› Use ${ctx.prefixo}manutencao 1\n╰━━━`;return ctx.reply(out);
    }
    const raw=ctx.args.join(" ");let chosen=/^\d+$/.test(raw)?rows[Number(raw)-1]:findPlayerTool(p,ctx.args,{filter:r=>!r.crime&&r.condition>=30}).chosen;
    if(!chosen)return ctx.reply("🧰 MANUTENÇÃO\n\nNão encontrei essa ferramenta.");
    const r=await maintainTool(p,chosen.type,chosen.tool.id,{groupId:ctx.jid});
    if(!r.ok){
      if(r.reason==="gold")return ctx.reply(`🧰 MANUTENÇÃO\n\nVocê precisa de ${formatRayGold(r.cost)}.`);
      if(r.reason==="active")return ctx.reply(`🧰 MANUTENÇÃO\n\nEssa ferramenta já está com manutenção ativa por mais ${r.uses} uso(s).`);
      return ctx.reply("🧰 MANUTENÇÃO\n\nNão foi possível fazer a manutenção dessa ferramenta.");
    }
    return ctx.reply(`🧰 MANUTENÇÃO CONCLUÍDA\n\n${r.name}\n🔧 O desgaste das próximas utilizações será menor.\n💰 ${formatRayGold(r.cost)}`);
  }
};