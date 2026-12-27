import { ensureRpgPlayer,blockIfFrozen } from "../../../rpg/utils/guard.js";
import { recyclePreview,recycleAll } from "../../../rpg/services/recyclingService.js";
export default {
 nome:"reciclar",aliases:["reciclagem"],soGrupo:true,
 executar:async(ctx)=>{
  const p=await ensureRpgPlayer(ctx);if(!p)return;if(await blockIfFrozen(ctx,p))return;
  const prev=recyclePreview(p);
  if(!ctx.args?.length){
    let out="╭━━━ ♻️ 𝗖𝗘𝗡𝗧𝗥𝗔𝗟 𝗗𝗘 𝗥𝗘𝗖𝗜𝗖𝗟𝗔𝗚𝗘𝗠\n┃\n";
    if(!prev.rows.length)out+="┣› Você não possui resíduos para reciclar.\n";
    for(const r of prev.rows)out+=`┣› ${r.qty}x ${r.name}\n`;
    if(prev.rows.length){
      out+=`┃\n┣› ♻️ ${prev.points} ponto(s) de reciclagem\n┣› ⭐ Recompensa: +${prev.xp} XP\n`;
      if(prev.repairDiscount)out+=`┣› 🔧 Benefício: ${prev.repairDiscount}% no próximo reparo\n`;
    }
    out+=`┃\n┣› ♻️ ${ctx.prefixo}reciclar tudo — reciclar resíduos\n`;
    out+=`┣› 🎒 ${ctx.prefixo}mochila — ver seus itens\n╰━━━`;return ctx.reply(out);
  }
  if(!["tudo","all"].includes(String(ctx.args[0]).toLowerCase()))return ctx.reply(`♻️ RECICLAGEM\n\nUse ${ctx.prefixo}reciclar tudo.`);
  const r=await recycleAll(p);if(!r.ok)return ctx.reply("♻️ RECICLAGEM\n\nVocê não possui resíduos para reciclar.");
  return ctx.reply(`♻️ RECICLAGEM CONCLUÍDA\n\n♻️ ${r.points} pontos\n⭐ +${r.xp} XP${r.repairDiscount?`\n🔧 ${r.repairDiscount}% de desconto no próximo reparo`:""}`);
 }
};