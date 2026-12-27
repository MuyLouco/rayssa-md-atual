// ════════════════════════════════════════════════════════
//   RPG — utils/activityCommand.js
//   Builder compartilhado por !minerar, !pescar, !lenhar e !explorar.
//   Visual: Gold embutido na frase.
// ════════════════════════════════════════════════════════

import { ensureRpgPlayer, blockIfFrozen } from "./guard.js";
import { checkAvailability, run } from "../services/activityService.js";
import { box } from "./textLayout.js";
import { formatMinutes, mentionTag } from "./format.js";
import { formatRayGold } from "../config/raycity.config.js";
import { pick } from "./random.js";
import { afterRpgAction } from "../services/tipService.js";

function pickPhrase(phraseBank, category) {
  const list = phraseBank[category] || phraseBank.normal || phraseBank.common || [];
  return pick(list) || "fez a atividade e ganhou +{gold} Gold.";
}

/**
 * @param {string} activityKey - chave em activities.config.js (work/mining/fishing/woodcutting)
 * @param {object} phraseBank - banco de frases (phrases/*.js)
 * @param {object} opts - { emoji, title, comando, noToolMessage }
 */
function buildActivityCommand(activityKey, phraseBank, opts) {
  const { emoji, title, comando } = opts;

  return async (ctx) => {
    const player = await ensureRpgPlayer(ctx);
    if (!player) return;
    if (await blockIfFrozen(ctx, player)) return;

    const avail = checkAvailability(player, activityKey);
    if (!avail.ok) {
      if (avail.reason === "cooldown") {
        return ctx.reply(
          box("⏳", "AGUARDE", [
            `Você precisa esperar mais ${formatMinutes(avail.remainingMinutes)}`,
            `┃  para usar ${ctx.prefixo}${comando} novamente.`,
          ])
        );
      }
      if (avail.reason === "dailyLimit") {
        return ctx.reply(
          box("📅", "LIMITE DIÁRIO", [
            `Você já usou ${ctx.prefixo}${comando} o máximo de`,
            `┃  vezes hoje (${avail.dailyLimit}x). Volte amanhã.`,
          ])
        );
      }
      if (avail.reason === "noTool") {
        return ctx.reply(
          box("🛠️", "FERRAMENTA NECESSÁRIA", [
            `Você precisa de uma ferramenta equipada`,
            `┃  para usar ${ctx.prefixo}${comando}.`,
            null,
            activityKey==="mining"?`Veja as picaretas em ${ctx.prefixo}loja mineracao.`:
            activityKey==="fishing"?`Veja as varas em ${ctx.prefixo}loja pesca.`:
            `Veja os machados em ${ctx.prefixo}loja lenha.`,
          ])
        );
      }
      if (avail.reason === "brokenTool") {
        return ctx.reply(
          box("🛠️", "FERRAMENTA QUEBRADA", [
            "Sua ferramenta equipada está quebrada.",
            `Use ${ctx.prefixo}oficina para repará-la.`,
          ])
        );
      }
      if (avail.reason === "fatigue") {
        const comFome=avail.conditionReason==="hunger", descansando=avail.conditionReason==="resting";
        if(descansando) return ctx.reply(box("😴","DESCANSANDO",["Você ainda está descansando.","Espere terminar para voltar às atividades."]));
        return ctx.reply(box(comFome?"🍗":"⚡",comFome?"FOME":"SEM ENERGIA",[
          comFome?"Você precisa comer antes de continuar.":"Você está sem energia suficiente para continuar.",
          comFome?`Use ${ctx.prefixo}usar <alimento>.`:`Use ${ctx.prefixo}descansar ou ${ctx.prefixo}hotel.`,
        ]));
      }
      return ctx.reply(box("⚠️", "INDISPONÍVEL", ["Não foi possível executar a ação agora."]));
    }

    const result = await run(player, activityKey, { groupId: ctx.jid });

    let phrase;
    const resourceActivity=["mining","fishing","woodcutting"].includes(activityKey);

    if(resourceActivity && result.category==="loss"){
      if(activityKey==="mining") phrase="explorou a área, mas não encontrou nenhum minério aproveitável.";
      else if(activityKey==="fishing") phrase="tentou a pesca, mas nenhum peixe foi coletado desta vez.";
      else phrase="procurou uma área de corte, mas não encontrou madeira aproveitável desta vez.";
    } else if(result.blockedResource && result.resource){
      if(activityKey==="mining") phrase=`encontrou ${result.resource.name}, mas sua ${result.toolName} não consegue minerar esse minério.`;
      else if(activityKey==="fishing") phrase=`fisgou ${result.resource.name}, mas sua ${result.toolName} não suporta esse tipo de pesca.`;
      else phrase=`encontrou ${result.resource.name}, mas seu ${result.toolName} não consegue cortar essa madeira.`;
    } else if(resourceActivity && result.resource && result.resourceStored){
      if(activityKey==="mining") phrase=`coletou ${result.resource.name}.`;
      else if(activityKey==="fishing") phrase=`pescou ${result.resource.name}.`;
      else phrase=`coletou ${result.resource.name}.`;
    } else if(resourceActivity && result.resource && !result.resourceStored){
      phrase=`encontrou ${result.resource.name}, mas não conseguiu levar o recurso.`;
    } else {
      phrase=pickPhrase(phraseBank,result.category).replace("{gold}",formatRayGold(Math.abs(result.gold)));
    }

    const tag=mentionTag(ctx.autorJid);
    const linhas=[`${tag} ${phrase}`];
    if(resourceActivity && result.resourceStored) linhas.push(`🎒 ${result.resource.name} foi guardado na mochila.`);
    linhas.push(`⭐ +${result.xp} XP`);
    if(result.firstDiscovery) linhas.push(`📖 Novo na coleção: ${result.resource.name}.`);
    if(result.resource && !result.blockedResource && !result.resourceStored) linhas.push(`🎒 Mochila cheia. ${result.resource.name} ficou para trás.`);
    if(result.residue?.stored) linhas.push(`♻️ Você também recolheu ${result.residue.qty}x ${result.residue.def.name}.`);
    if(result.residue?.rolled && !result.residue.stored && result.residue.reason==="capacity") linhas.push(`♻️ ${result.residue.def.name} ficou para trás por falta de espaço.`);
    if(result.rareEvent) linhas.push(`✨ ${result.rareEvent.text}`);
    if(result.newAchievements?.length===1) linhas.push(`🏆 Conquista desbloqueada: ${result.newAchievements[0].name}.`);
    else if(result.newAchievements?.length>1) linhas.push(`🏆 ${result.newAchievements.length} conquistas desbloqueadas. Use ${ctx.prefixo}conquistas.`);

    if (result.toolBroke) {
      linhas.push(null, `⚠️ Sua ${result.toolName} quebrou! Use ${ctx.prefixo}oficina para repará-la.`);
    }
    if (result.leveledUp) {
      linhas.push(null, `⭐ NÍVEL ${result.newLevel}!`);
      if (result.levelRewardGold) linhas.push(`🎁 +${formatRayGold(result.levelRewardGold)}`);
    }

    await ctx.replyMention(box(emoji, title, linhas), [ctx.autorJid]);

    const forced=result.toolBroke
      ? `💡 Não sabe como cuidar da ferramenta quebrada? Use ${ctx.prefixo}oficina para ver reparo, manutenção e outras opções.`
      : (result.resource && !result.blockedResource && !result.resourceStored
          ? `💡 Sua mochila está cheia. Use ${ctx.prefixo}venderrecursos para liberar espaço com suas coletas; resíduos podem ser levados em ${ctx.prefixo}reciclar.`
          : (result.resource && result.firstDiscovery
              ? `💡 Quer acompanhar suas descobertas? Use ${ctx.prefixo}colecao ${activityKey==="mining"?"mineracao":activityKey==="fishing"?"pesca":"lenha"}.`
              : null));
    const tips=await afterRpgAction(ctx,player,{context:activityKey,forceTip:forced});
    if(tips.individual) await ctx.reply(`💡 ${tips.individual}`);
    if(tips.collective) await ctx.reply(tips.collective);
  };
}

export { buildActivityCommand };
