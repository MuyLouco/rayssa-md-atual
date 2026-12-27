import { ensureRpgPlayer, blockIfFrozen } from "../../../rpg/utils/guard.js";
import { listPlayerTools, findPlayerTool } from "../../../rpg/services/workshopViewService.js";
import { getNextUpgradeCost, upgradeTool } from "../../../rpg/services/workshopService.js";
import { formatRayGold } from "../../../rpg/config/raycity.config.js";
export default {
  nome:"melhorar", aliases:["upgrade"], soGrupo:true,
  executar:async(ctx)=>{
    const p=await ensureRpgPlayer(ctx); if(!p)return; if(await blockIfFrozen(ctx,p))return;
    const rows=listPlayerTools(p).filter(r=>r.upgrade<5);
    if(!rows.length)return ctx.reply("🔧 MELHORAR\n\nTodos os seus equipamentos já estão em 5/5.");
    if(!ctx.args?.length){
      let out="╭━━━ 🔧 𝗠𝗘𝗟𝗛𝗢𝗥𝗔𝗥 𝗘𝗤𝗨𝗜𝗣𝗔𝗠𝗘𝗡𝗧𝗢\n┃\n";
      rows.forEach((r,i)=>{out+=`┣› ${i+1}. ${r.name} • ${r.upgrade}/5\n┃  Próxima: ${formatRayGold(getNextUpgradeCost(r.tool,r.type))}\n┃\n`;});
      out+=`┣› Use ${ctx.prefixo}melhorar 1\n╰━━━`;
      return ctx.reply(out);
    }
    const raw=ctx.args.join(" "); let chosen=null;
    if(/^\d+$/.test(raw))chosen=rows[Number(raw)-1]||null;
    else chosen=findPlayerTool(p,ctx.args,{filter:r=>r.upgrade<5}).chosen;
    if(!chosen)return ctx.reply(`🔧 MELHORAR\n\nNão encontrei esse equipamento.\nUse ${ctx.prefixo}melhorar para ver a lista.`);
    const r=await upgradeTool(p,chosen.type,chosen.tool.id,{groupId:ctx.jid});
    if(!r.ok){
      if(r.reason==="gold")return ctx.reply(`🔧 MELHORAR\n\nVocê precisa de ${formatRayGold(r.cost)}.`);
      if(r.reason==="max")return ctx.reply("🔧 MELHORAR\n\nEsse equipamento já está em 5/5.");
      return ctx.reply("🔧 MELHORAR\n\nNão consegui melhorar esse equipamento.");
    }
    return ctx.reply(`🔧 EQUIPAMENTO MELHORADA\n\n${chosen.name}\nMelhoria: ${r.level}/5\n💰 Custo: ${formatRayGold(r.cost)}`);
  }
};