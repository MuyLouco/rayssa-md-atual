import { ensureRpgPlayer } from "../../../rpg/utils/guard.js";
import { currentProperty,storageWeight } from "../../../rpg/services/propertyService.js";
export default {
  nome:"casa",aliases:["meuimovel","meuimóvel"],soGrupo:true,
  executar:async(ctx)=>{
    const p=await ensureRpgPlayer(ctx);if(!p)return;const prop=currentProperty(p);
    if(!prop)return ctx.reply(`🏠 PATRIMÔNIO\n\nVocê ainda não possui imóvel.\nUse ${ctx.prefixo}imoveis.`);
    return ctx.reply(`╭━━━ 🏠 𝗣𝗔𝗧𝗥𝗜𝗠𝗢̂𝗡𝗜𝗢\n┃\n┣› ${prop.name}\n┣› 📦 Depósito: ${storageWeight(p).toFixed(1)}kg / ${prop.storageKg}kg\n┣› 😴 Conforto: +${prop.restBonusPct}% no descanso\n╰━━━`);
  }
};