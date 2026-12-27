import { ensureRpgPlayer,blockIfFrozen } from "../../../rpg/utils/guard.js";
import { ensurePropertyState,withdrawTool } from "../../../rpg/services/propertyService.js";
import { getToolItem } from "../../../rpg/services/toolService.js";
export default {
  nome:"retirarferramenta",aliases:["retirarequipamento"],soGrupo:true,
  executar:async(ctx)=>{
    const p=await ensureRpgPlayer(ctx);if(!p)return;if(await blockIfFrozen(ctx,p))return;
    const rows=ensurePropertyState(p).storage.tools||[];
    if(!ctx.args?.length){
      let out="╭━━━ 🧰 𝗥𝗘𝗧𝗜𝗥𝗔𝗥 𝗙𝗘𝗥𝗥𝗔𝗠𝗘𝗡𝗧𝗔\n┃\n";
      if(!rows.length)out+="┣› Nenhuma ferramenta guardada.\n";
      rows.forEach((r,i)=>out+=`┣› ${i+1}. ${getToolItem(r.type,r.tool?.tier)?.name||"Ferramenta"}\n`);
      out+=`┃\n┣› Use ${ctx.prefixo}retirarferramenta 1\n╰━━━`;return ctx.reply(out);
    }
    const r=await withdrawTool(p,Number(ctx.args[0])-1);
    if(!r.ok){
      if(r.reason==="backpack")return ctx.reply("🎒 MOCHILA\n\nNão há espaço para retirar essa ferramenta.");
      return ctx.reply("🧰 DEPÓSITO\n\nFerramenta não encontrada.");
    }
    return ctx.reply(`🧰 FERRAMENTA RETIRADA\n\n${r.name}`);
  }
};