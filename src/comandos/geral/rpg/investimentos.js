import { ensureRpgPlayer } from "../../../rpg/utils/guard.js";
import { ensureInvestmentState, maturedAmount } from "../../../rpg/services/investmentService.js";
import { formatRayGold } from "../../../rpg/config/raycity.config.js";
function remain(ms){const m=Math.ceil(ms/60000);if(m<=60)return `${Math.max(1,m)} min`;const h=Math.ceil(m/60);return `${h}h`;}
export default {
  nome:"investimentos",aliases:["meusinvestimentos"],soGrupo:true,
  executar:async(ctx)=>{
    const p=await ensureRpgPlayer(ctx);if(!p)return;
    const list=ensureInvestmentState(p).filter(i=>!i.claimed);
    if(!list.length)return ctx.reply(`📈 INVESTIMENTOS\n\nVocê não possui aplicações ativas.\nUse ${ctx.prefixo}investir para começar.\n👩‍💼 Gestão: ${ctx.prefixo}rayssa`);
    let out="╭━━━ 📈 𝗠𝗘𝗨𝗦 𝗜𝗡𝗩𝗘𝗦𝗧𝗜𝗠𝗘𝗡𝗧𝗢𝗦\n┃\n";
    list.forEach((i,idx)=>{
      const ready=Date.now()>=i.maturesAt;
      const total=maturedAmount(i),profit=total-i.amount;
      out+=`┣› ${idx+1}. ${i.planName}\n┃  Aplicado: ${formatRayGold(i.amount)}\n┃  Retorno: ${formatRayGold(total)} (+${formatRayGold(profit)})\n┃  ${ready?"🟢 PRONTO PARA RESGATE":`⏳ Falta: ${remain(i.maturesAt-Date.now())}`}\n`;
    });
    out+=`┃\n┣› Resgatar: ${ctx.prefixo}resgatarinvestimento 1\n┣› Gestão: ${ctx.prefixo}rayssa\n╰━━━`;
    return ctx.reply(out);
  }
};