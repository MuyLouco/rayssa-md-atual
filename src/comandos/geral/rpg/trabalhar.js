// RAY CITY — trabalhar usa o emprego escolhido.

import { ensureRpgPlayer, blockIfFrozen } from "../../../rpg/utils/guard.js";
import { runShift } from "../../../rpg/services/professionService.js";
import { formatMinutes } from "../../../rpg/utils/format.js";
import { formatRayGold } from "../../../rpg/config/raycity.config.js";

export default {
  nome: "trabalhar",
  aliases: ["trabalho", "work", "expediente"],
  soGrupo: true,
  executar: async (ctx) => {
    const player = await ensureRpgPlayer(ctx);
    if (!player) return;
    if (await blockIfFrozen(ctx, player)) return;

    const result = await runShift(player, { groupId: ctx.jid });
    if (!result.ok) {
      if (result.reason === "noProfession") {
        return ctx.reply(
          "💼 TRABALHO\n\n" +
          "Você ainda não escolheu sua profissão na RAY CITY.\n\n" +
          `Use ${ctx.prefixo}emprego e escolha seu primeiro emprego.`
        );
      }
      if (result.reason === "cooldown") {
        return ctx.reply(
          "⏳ CALMA AÍ\n\n" +
          "Você acabou de trabalhar agora há pouco.\n\n" +
          `Tente de novo em ${formatMinutes(result.remainingMinutes)}.`
        );
      }
      if (result.reason === "fatigue") {
        if(result.conditionReason==="resting") return ctx.reply("😴 DESCANSANDO\n\nVocê ainda está descansando. Espere terminar para voltar ao trabalho.");
        const comFome=result.conditionReason==="hunger";
        return ctx.reply(`${comFome?"🍗 FOME":"⚡ SEM ENERGIA"}\n\n`+
          (comFome?`Você precisa comer antes de trabalhar.\nUse ${ctx.prefixo}usar <alimento>.`:`Você precisa recuperar energia.\nUse ${ctx.prefixo}descansar ou ${ctx.prefixo}hotel.`));
      }
      return ctx.reply("💼 TRABALHO\n\nNão deu pra trabalhar agora.");
    }

    const phrase = String(result.phrase || "fez um corre na cidade e GANHOU {gold}.")
      .replace("{gold}", formatRayGold(result.gold));

    let extra=`\n⭐ +${result.xpResult?.xpAdded||0} XP`;
    if(result.xpResult?.leveledUp){
      extra += `\n\n⭐ NÍVEL ${result.xpResult.newLevel}!`;
      if(result.levelRewardGold) extra += `\n🎁 +${formatRayGold(result.levelRewardGold)}`;
    }
    return ctx.reply("💼 TRABALHO\n\n" + `${phrase}${extra}`);
  },
};
