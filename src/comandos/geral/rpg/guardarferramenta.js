import { ensureRpgPlayer,blockIfFrozen } from "../../../rpg/utils/guard.js";
import { listPlayerTools } from "../../../rpg/services/workshopViewService.js";
import { storeTool } from "../../../rpg/services/propertyService.js";
export default {
  nome:"guardarferramenta",aliases:["guardarequipamento"],soGrupo:true,
  executar:async(ctx)=>{
    const p=await ensureRpgPlayer(ctx);if(!p)return;if(await blockIfFrozen(ctx,p))return;
    const rows=listPlayerTools(p).filter(r=>!r.crime);
    if(!ctx.args?.length){
      let out="╭━━━ 🧰 𝗚𝗨𝗔𝗥𝗗𝗔𝗥 𝗙𝗘𝗥𝗥𝗔𝗠𝗘𝗡𝗧𝗔\n┃\n";
      rows.forEach((r,i)=>out+=`┣› ${i+1}. ${r.name}${r.tool.equipped?" • Equipada":""}\n`);
      out+=`┃\n┣› Use ${ctx.prefixo}guardarferramenta 1\n╰━━━`;return ctx.reply(out);
    }
    const row=rows[Number(ctx.args[0])-1];if(!row)return ctx.reply("🧰 DEPÓSITO\n\nFerramenta não encontrada.");
    const r=await storeTool(p,row.type,row.tool.id);
    if(!r.ok){
      if(r.reason==="property")return ctx.reply("📦 DEPÓSITO\n\nVocê precisa de um imóvel.");
      if(r.reason==="capacity")return ctx.reply("📦 DEPÓSITO\n\nNão há espaço suficiente.");
      return ctx.reply("🧰 DEPÓSITO\n\nNão foi possível guardar.");
    }
    return ctx.reply(`🧰 FERRAMENTA GUARDADA\n\n${r.name}`);
  }
};