import { ensureRpgPlayer, blockIfFrozen } from "../../../rpg/utils/guard.js";
import { listPlayerTools, findPlayerTool } from "../../../rpg/services/workshopViewService.js";
import { requestSell } from "../../../rpg/services/workshopService.js";
import { formatRayGold } from "../../../rpg/config/raycity.config.js";
export default {
  nome:"vender", aliases:["revender"], soGrupo:true,
  executar:async(ctx)=>{
    const p=await ensureRpgPlayer(ctx); if(!p)return; if(await blockIfFrozen(ctx,p))return;
    const rows=listPlayerTools(p);
    if(!rows.length)return ctx.reply("💰 VENDER EQUIPAMENTO\n\nVocê não possui equipamentos.");
    if(!ctx.args?.length){
      let out="╭━━━ 💰 𝗩𝗘𝗡𝗗𝗘𝗥 𝗘𝗤𝗨𝗜𝗣𝗔𝗠𝗘𝗡𝗧𝗢\n┃\n";
      rows.forEach((r,i)=>{out+=`┣› ${i+1}. ${r.name}\n┃  ${r.upgrade}/5 • Estado ${Math.round(r.condition)}%\n┃\n`;});
      out+=`┣› Use ${ctx.prefixo}vender 1\n┣› ou ${ctx.prefixo}vender picareta ferro\n╰━━━`;
      return ctx.reply(out);
    }
    const {chosen}=findPlayerTool(p,ctx.args);
    if(!chosen)return ctx.reply(`💰 VENDER EQUIPAMENTO\n\nNão encontrei esse equipamento.\nUse ${ctx.prefixo}vender para ver a lista.`);
    const r=await requestSell(p,chosen.type,chosen.tool.id);
    if(!r.ok)return ctx.reply("💰 VENDA\n\nNão consegui preparar essa venda.");
    return ctx.reply(
`╭━━━ 💰 𝗖𝗢𝗡𝗙𝗜𝗥𝗠𝗔𝗥 𝗩𝗘𝗡𝗗𝗔
┃
┣› ${chosen.name}
┣› 🔋 Estado: ${Math.round(chosen.condition)}%
┣› 🔧 Melhoria: ${chosen.upgrade}/5
┣› 💰 Valor: ${formatRayGold(r.value)}
┃
┣› ⚠️ O equipamento será removido.
┃
┣› Use ${ctx.prefixo}confirmar para vender.
┣› ⏱️ Expira em 2 minutos.
╰━━━`);
  }
};