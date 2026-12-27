import { ensureRpgPlayer } from "../../../rpg/utils/guard.js";
import { PROPERTIES,currentProperty } from "../../../rpg/services/propertyService.js";
import { formatRayGold } from "../../../rpg/config/raycity.config.js";
export default {
  nome:"imoveis",aliases:["imóveis","moradias"],soGrupo:true,
  executar:async(ctx)=>{
    const p=await ensureRpgPlayer(ctx);if(!p)return;const atual=currentProperty(p);
    let out="╭━━━ 🏠 𝗜𝗠𝗢́𝗩𝗘𝗜𝗦 • 𝗥𝗔𝗬 𝗖𝗜𝗧𝗬\n┃\n";
    PROPERTIES.forEach((x,i)=>{
      const own=atual?.key===x.key?" • ✅ Atual":"";
      out+=`┣› ${i+1}. ${x.name}${own}\n┃  🔓 Nv.${x.level} • 📦 ${x.storageKg}kg • ${formatRayGold(x.price)}\n`;
    });
    out+=`┃\n┣› 🏠 ${ctx.prefixo}comprarimovel <nº> — comprar\n`;
    out+=`┣› 📦 ${ctx.prefixo}deposito — armazenamento\n╰━━━`;return ctx.reply(out);
  }
};