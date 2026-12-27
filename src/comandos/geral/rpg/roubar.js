import { ensureRpgPlayer, blockIfFrozen } from "../../../rpg/utils/guard.js";
import { getOrCreatePlayer } from "../../../rpg/services/playerService.js";
import { checkAvailability, attemptRobbery } from "../../../rpg/services/crimeService.js";
import { box } from "../../../rpg/utils/textLayout.js";
import { formatMinutes, mentionTag } from "../../../rpg/utils/format.js";
import { formatRayGold } from "../../../rpg/config/raycity.config.js";

export default {
  nome:"roubar",aliases:["assaltar"],soGrupo:true,
  executar:async(ctx)=>{
    const robber=await ensureRpgPlayer(ctx);if(!robber)return;if(await blockIfFrozen(ctx,robber))return;
    const alvo=ctx.getAlvo(ctx.args);
    if(!alvo)return ctx.reply(box("🥷","ROUBO",[`Use: ${ctx.prefixo}roubar @pessoa`]));
    if(alvo.isSelf)return ctx.reply(box("🥷","ROUBO",["Você não pode roubar de si mesmo."]));
    const victim=await getOrCreatePlayer(ctx.jid,alvo.jid,alvo.nome);
    const a=checkAvailability(robber,victim);
    if(!a.ok){
      if(a.reason==="condition"){
        if(a.conditionReason==="resting")return ctx.reply(box("😴","DESCANSANDO",["Você está descansando e não pode sair roubando agora."]));
        if(a.conditionReason==="hunger")return ctx.reply(box("🍗","FOME",["Você está com fome demais para tentar um roubo.","Coma alguma coisa primeiro."]));
        return ctx.reply(box("⚡","SEM ENERGIA",["Você está cansado demais para tentar um roubo.",`Use ${ctx.prefixo}descansar ou ${ctx.prefixo}hotel.`]));
      }
      if(a.reason==="cooldown")return ctx.reply(box("⏳","AGUARDE",[`Espere mais ${formatMinutes(a.remainingMinutes)} para tentar outro roubo.`]));
      if(a.reason==="robberBeginner")return ctx.reply(box("🛡️","PROTEÇÃO INICIAL",["Enquanto estiver nos níveis 1–5 você não pode roubar ninguém."]));
      if(a.reason==="beginnerProtected")return ctx.reply(box("🛡️","JOGADOR PROTEGIDO",[`${mentionTag(alvo.jid)} ainda está na proteção inicial.`,`A proteção termina após o nível 5.`]));
      if(a.reason==="robberTempProtected")return ctx.reply(box("🔐","SEGURANÇA ATIVA",[`Você está protegido e não pode roubar.`,`Use ${ctx.prefixo}protecao encerrar se quiser voltar ao risco.`]));
      if(a.reason==="victimTempProtected")return ctx.reply(box("🔐","SEGURANÇA ATIVA",["Essa pessoa contratou segurança temporária."]));
      if(a.reason==="victimShield")return ctx.reply(box("⏳","ALVO EM ALERTA",["Essa pessoa acabou de passar por uma tentativa de roubo. Tente outro alvo por enquanto."]));
      if(a.reason==="victimEmpty")return ctx.reply(box("🥷","ROUBO",["Essa pessoa está sem Gold na carteira."]));
      return ctx.reply(box("🥷","ROUBO",["Não foi possível tentar esse roubo agora."]));
    }
    const r=await attemptRobbery(robber,victim,{groupId:ctx.jid});
    const rt=`@${ctx.autorJid.split("@")[0]}`, vt=`@${alvo.jid.split("@")[0]}`;
    let lines=[];
    const defenseKey=r.defense?.def?.key;
    const defenseFailText = defenseKey==="bolsa_discreta"
      ? `${rt} tentou encontrar o Gold de ${vt}, mas a Bolsa Discreta passou batida.`
      : defenseKey==="mochila_antifurto"
      ? `${rt} tentou acessar a Mochila Antifurto de ${vt}, mas não conseguiu abrir a tempo.`
      : defenseKey==="colete_reforcado"
      ? `${vt} percebeu a aproximação e o Colete Reforçado ajudou a segurar o confronto.`
      : defenseKey==="escudo"
      ? `${vt} bloqueou a tentativa com o Escudo antes que ${rt} conseguisse levar algo.`
      : defenseKey==="escudo_pesado"
      ? `${rt} avançou, mas o Escudo Pesado de ${vt} segurou o impacto e o roubo falhou.`
      : null;
    if(r.success){
      lines=[`${rt} encontrou uma brecha e conseguiu levar ${formatRayGold(r.amount)} de ${vt}.`];
      if(r.defenseWear?.broke)lines.push(null,"💥 A proteção da vítima não aguentou e quebrou.");
      if(r.weaponWear?.broke)lines.push(null,"💥 A arma usada no roubo quebrou durante a ação.");
    }else if(r.outcome==="police"){
      lines=[`🚓 A polícia apareceu no pior momento e ${rt} precisou abandonar a tentativa.`];
      if(r.lossAmount)lines.push(`💸 A confusão custou ${formatRayGold(r.lossAmount)}.`);
    }else if(r.outcome==="reaction"){
      lines=[defenseFailText || `${vt} percebeu a tentativa e reagiu antes que ${rt} conseguisse pegar qualquer coisa.`];
      if(r.lossAmount)lines.push(`💸 ${rt} saiu no prejuízo de ${formatRayGold(r.lossAmount)}.`);
    }else if(r.outcome==="clash"){
      lines=[defenseFailText || `⚔️ ${rt} tentou avançar, mas ${vt} reagiu e o roubo virou confronto.`];
    }else if(r.outcome==="bad"){
      lines=[`💥 Deu tudo errado para ${rt}. O roubo falhou e a fuga saiu cara.`];
      if(r.lossAmount)lines.push(`💸 Prejuízo: ${formatRayGold(r.lossAmount)}.`);
    }else{
      lines=[`${rt} tentou agir na distração de ${vt}, mas perdeu o momento e saiu sem nada.`];
    }
    if(r.weaponWear?.broke)lines.push(null,"⚔️ A arma não aguentou o impacto e quebrou.");
    if(r.defenseWear?.broke)lines.push(null,"🛡️ A proteção não aguentou o impacto e quebrou.");
    if(r.xpResult?.xpAdded) lines.push(`⭐ +${r.xpResult.xpAdded} XP`);
    if(r.xpResult?.leveledUp){
      lines.push(null,`⭐ NÍVEL ${r.xpResult.newLevel}!`);
      if(r.levelRewardGold)lines.push(`🎁 +${formatRayGold(r.levelRewardGold)}`);
    }
    return ctx.replyMention(box("🥷","ROUBO",lines),[ctx.autorJid,alvo.jid]);
  }
};