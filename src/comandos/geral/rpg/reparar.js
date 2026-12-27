import { ensureRpgPlayer, blockIfFrozen } from "../../../rpg/utils/guard.js";
import { listPlayerTools, findPlayerTool } from "../../../rpg/services/workshopViewService.js";
import { requestRepair, getRepairCost } from "../../../rpg/services/workshopService.js";
import { formatRayGold } from "../../../rpg/config/raycity.config.js";
export default {
  nome:"reparar", aliases:["consertar"], soGrupo:true,
  executar:async(ctx)=>{
    const p=await ensureRpgPlayer(ctx); if(!p)return; if(await blockIfFrozen(ctx,p))return;
    const damaged=listPlayerTools(p).filter(r=>r.crime ? r.condition<100 : r.condition < (r.maxCondition||100)-0.05);
    if(!damaged.length)return ctx.reply("🔧 REPARAR\n\nSeus equipamentos já estão em perfeito estado.");
    if(!ctx.args?.length){
      let out="╭━━━ 🔧 𝗥𝗘𝗣𝗔𝗥𝗔𝗥 𝗘𝗤𝗨𝗜𝗣𝗔𝗠𝗘𝗡𝗧𝗢\n┃\n";
      damaged.forEach((r,i)=>{out+=`┣› ${i+1}. ${r.name}\n┃  ${r.upgrade}/5 • Estado ${Math.round(r.condition)}%\n┃\n`;});
      out+=`┣› Use ${ctx.prefixo}reparar 1\n╰━━━`;
      return ctx.reply(out);
    }
    const raw=ctx.args.join(" ");
    let chosen=null;
    if(/^\d+$/.test(raw)) chosen=damaged[Number(raw)-1]||null;
    else chosen=findPlayerTool(p,ctx.args,{filter:r=>r.crime ? r.condition<100 : r.condition < (r.maxCondition||100)-0.05}).chosen;
    if(!chosen)return ctx.reply(`🔧 REPARAR\n\nNão encontrei esse equipamento.\nUse ${ctx.prefixo}reparar para ver a lista.`);
    const r=await requestRepair(p,chosen.type,chosen.tool.id);
    if(!r.ok && r.reason==="perfect")return ctx.reply("🔧 REPARAR\n\nEsse equipamento já está em 100%.");
    if(!r.ok)return ctx.reply("🔧 REPARAR\n\nNão consegui preparar o reparo.");
    return ctx.reply(
`╭━━━ 🔧 𝗖𝗢𝗡𝗙𝗜𝗥𝗠𝗔𝗥 𝗥𝗘𝗣𝗔𝗥𝗢
┃
┣› ${chosen.name}
┣› 🔋 Estado: ${Math.round(chosen.condition)}% → ${Math.round(chosen.crime?100:(chosen.maxCondition||100))}%
┣› 💰 Reparo: ${formatRayGold(r.cost)}
┃
┣› ⚠️ O reparo ainda NÃO foi realizado.
┃
┣› Use ${ctx.prefixo}confirmar para concluir.
┣› ⏱️ Expira em 2 minutos.
╰━━━`);
  }
};