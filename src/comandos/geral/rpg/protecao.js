import { ensureRpgPlayer, blockIfFrozen } from "../../../rpg/utils/guard.js";
import { TEMP_PROTECTIONS } from "../../../rpg/config/shop.config.js";
import { crimeConfig } from "../../../rpg/config/crime.config.js";
import { removeGold } from "../../../rpg/services/financeService.js";
import { saveData } from "../../../rpg/services/persistenceService.js";
import { formatRayGold } from "../../../rpg/config/raycity.config.js";

const labels={"15m":"15 minutos","30m":"30 minutos","1h":"1 hora","3h":"3 horas"};
function left(until){return Math.max(0,Math.ceil((until-Date.now())/60000));}

export default {
  nome:"protecao",aliases:["proteção","seguranca","segurança"],soGrupo:true,
  executar:async(ctx)=>{
    const p=await ensureRpgPlayer(ctx);if(!p)return;if(await blockIfFrozen(ctx,p))return;
    p.crime ||= {};
    const arg=String(ctx.args?.[0]||"").toLowerCase();

    if(arg==="encerrar"||arg==="cancelar"){
      if(Number(p.crime.tempProtectionUntil||0)<=Date.now())return ctx.reply("🔐 SEGURANÇA\n\nVocê não está com segurança temporária ativa.");
      p.crime.tempProtectionUntil=0;
      p.crime.tempProtectionCooldownUntil=Date.now()+crimeConfig.tempProtectionCooldownMinutes*60000;
      await saveData({critical:true});
      return ctx.reply(`🔐 SEGURANÇA ENCERRADA\n\nVocê voltou ao sistema de roubo.\n⚠️ O tempo restante não foi reembolsado.`);
    }

    if(Number(p.crime.tempProtectionUntil||0)>Date.now()){
      return ctx.reply(`🔐 SEGURANÇA TEMPORÁRIA\n\nVocê está protegido por mais ${left(p.crime.tempProtectionUntil)} min.\nEnquanto estiver protegido, também não pode roubar.\n\nUse ${ctx.prefixo}protecao encerrar para sair antes.`);
    }

    if(!arg){
      let out="╭━━━ 🔐 𝗦𝗘𝗚𝗨𝗥𝗔𝗡𝗖̧𝗔 𝗧𝗘𝗠𝗣𝗢𝗥𝗔́𝗥𝗜𝗔\n┃\n";
      TEMP_PROTECTIONS.forEach((x,i)=>{out+=`┣› ${i+1}. ${labels[x.key]} » ${formatRayGold(x.price)}\n`;});
      out+=`┃\n┣› Use ${ctx.prefixo}protecao 1\n┣› Durante a proteção você não pode roubar.\n╰━━━`;
      return ctx.reply(out);
    }

    if((p.progression?.level||1)<=crimeConfig.beginnerMaxLevel){
      return ctx.reply("🛡️ PROTEÇÃO INICIAL\n\nVocê ainda está protegido gratuitamente até passar do nível 5.");
    }

    const cd=Number(p.crime.tempProtectionCooldownUntil||0);
    if(cd>Date.now())return ctx.reply(`⏳ SEGURANÇA\n\nVocê poderá contratar outra proteção em ${left(cd)} min.`);

    let plan=null;
    if(/^\d+$/.test(arg))plan=TEMP_PROTECTIONS[Number(arg)-1]||null;
    else plan=TEMP_PROTECTIONS.find(x=>x.key===arg)||null;
    if(!plan)return ctx.reply(`🔐 SEGURANÇA\n\nUse ${ctx.prefixo}protecao para ver as opções.`);

    const paid=await removeGold(null,p,plan.price,{reason:"seguranca_temporaria",category:"security",groupId:ctx.jid,save:false});
    if(!paid.ok)return ctx.reply(`🔐 SEGURANÇA\n\nVocê precisa de ${formatRayGold(plan.price)} na carteira.`);
    const until=Date.now()+plan.minutes*60000;
    p.crime.tempProtectionUntil=until;
    p.crime.tempProtectionCooldownUntil=until+crimeConfig.tempProtectionCooldownMinutes*60000;
    await saveData({critical:true});
    return ctx.reply(`🔐 SEGURANÇA ATIVADA\n\n🛡️ Proteção total por ${labels[plan.key]}.\n💰 Custo: ${formatRayGold(plan.price)}\n\n⚠️ Enquanto estiver protegido, você também não pode roubar.`);
  }
};