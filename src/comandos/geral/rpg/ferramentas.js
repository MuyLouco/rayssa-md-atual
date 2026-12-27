import { ensureRpgPlayer } from "../../../rpg/utils/guard.js";
import { listPlayerTools } from "../../../rpg/services/workshopViewService.js";
export default {
  nome:"ferramentas", aliases:["equipamentos","meusequipamentos"], soGrupo:true,
  executar:async(ctx)=>{
    const p=await ensureRpgPlayer(ctx); if(!p)return;
    const rows=listPlayerTools(p);
    if(!rows.length)return ctx.reply(`🧰 EQUIPAMENTOS\n\nVocê ainda não possui equipamentos.`);
    let out="╭━━━ 🧰 𝗦𝗘𝗨𝗦 𝗘𝗤𝗨𝗜𝗣𝗔𝗠𝗘𝗡𝗧𝗢𝗦\n┃\n";
    rows.forEach((r,i)=>{
      const eq=r.tool.equipped?" • Equipada":"";
      const quality=!r.crime&&r.quality?` • ${r.quality}`:"";
      const max=!r.crime&&r.maxCondition<100?` • Máx. ${Math.round(r.maxCondition)}%`:"";
      out+=`┣› ${i+1}. ${r.name}${eq}\n┃  ${r.upgrade}/5 • Estado ${Math.round(r.condition)}%${quality}${max}\n┃\n`;
    });
    out+="╰━━━";
    return ctx.reply(out);
  }
};