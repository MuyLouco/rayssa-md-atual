import { ensureRpgPlayer } from "../../../rpg/utils/guard.js";
import { currentDayKey, touchPlayer } from "../../../rpg/services/playerService.js";
import { addGold } from "../../../rpg/services/financeService.js";
import { saveData } from "../../../rpg/services/persistenceService.js";
import { formatRayGold } from "../../../rpg/config/raycity.config.js";
import { randInt } from "../../../rpg/utils/random.js";
import { reserveDailyClaim, releaseDailyClaim, syncLegacyDailyClaim } from "../../../rpg/services/dailyClaimService.js";

const DAILY_BY_STREAK=[500,650,800,1000,1250,1500,2000];

export default {
  nome:"diario",aliases:["daily"],soGrupo:true,
  executar:async(ctx)=>{
    const player=await ensureRpgPlayer(ctx);if(!player)return;
    const today=currentDayKey();

    if(syncLegacyDailyClaim(ctx.jid,ctx.autorJid,player,today) ||
       !reserveDailyClaim(ctx.jid,ctx.autorJid,today)) {
      return ctx.reply("🎁 DIÁRIO\n\nVocê já recebeu sua recompensa de hoje.\n\nO Diário libera novamente à meia-noite.");
    }

    try {
      const lastBonusAt=Number(player.metadata.lastDailyBonusAt||0);
      const continued=lastBonusAt>0 && Date.now()-lastBonusAt < 48*60*60*1000;
      const streak=continued?Math.min(30,(player.metadata.dailyStreak||0)+1):1;
      const gold=DAILY_BY_STREAK[streak-1]||randInt(1500,2500);

      player.metadata.dailyStreak=streak;
      player.metadata.lastDailyBonus=today;
      player.metadata.lastDailyBonusAt=Date.now();
      touchPlayer(player);
      await addGold(null,player,gold,{reason:"daily_bonus",category:"daily",groupId:ctx.jid,save:false});
      await saveData({critical:true});

      return ctx.reply(`🎁 DIÁRIO\n\nVocê passou na RAY CITY hoje\ne recebeu ${formatRayGold(gold)}.\n\nSequência: ${streak} dia(s).`);
    } catch(e) {
      releaseDailyClaim(ctx.jid,ctx.autorJid,today);
      return ctx.reply("🎁 DIÁRIO\n\nNão consegui processar sua recompensa agora.");
    }
  }
};