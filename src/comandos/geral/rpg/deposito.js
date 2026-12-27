import { ensureRpgPlayer } from "../../../rpg/utils/guard.js";
import { currentProperty,storageWeight,storageRows } from "../../../rpg/services/propertyService.js";
export default {
  nome:"deposito",aliases:["depósito","armazenamento"],soGrupo:true,
  executar:async(ctx)=>{
    const p=await ensureRpgPlayer(ctx);if(!p)return;const prop=currentProperty(p);
    if(!prop)return ctx.reply(`📦 DEPÓSITO\n\nVocê precisa de um imóvel para ter depósito.\nUse ${ctx.prefixo}imoveis.`);
    const rows=storageRows(p);
    let out=`╭━━━ 📦 𝗗𝗘𝗣𝗢́𝗦𝗜𝗧𝗢 • ${prop.name.toUpperCase()}\n┃\n┣› ${storageWeight(p).toFixed(1)}kg / ${prop.storageKg}kg\n┃\n`;
    if(!rows.length)out+="┣› Depósito vazio.\n";else rows.slice(0,20).forEach(r=>out+=`┣› ${r.qty}x ${r.name}\n`);
    out+=`┃\n┣› 📥 ${ctx.prefixo}guardar <item> <qtd>\n`;
    out+=`┣› 📤 ${ctx.prefixo}retirar <item> <qtd>\n`;
    out+=`┣› 🎒 ${ctx.prefixo}mochila — ver mochila\n╰━━━`;return ctx.reply(out);
  }
};