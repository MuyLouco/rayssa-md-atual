import { isRpgEnabled } from "./groupService.js";
import { getOrCreatePlayer, currentDayKey, touchPlayer } from "./playerService.js";
import { addGold } from "./financeService.js";
import { saveData } from "./persistenceService.js";
import { logEvent } from "./logService.js";
import { mentionTag } from "../utils/format.js";
import { formatRayGold } from "../config/raycity.config.js";
import { randInt } from "../utils/random.js";
import { reserveDailyClaim, releaseDailyClaim, syncLegacyDailyClaim } from "./dailyClaimService.js";

const DAILY_BY_STREAK = [500,650,800,1000,1250,1500,2000];

async function checkDailyBonus(ctx) {
  if(!ctx.eGrupo) return null;
  const enabled=await isRpgEnabled(ctx.jid);
  if(!enabled) return null;

  const player=await getOrCreatePlayer(ctx.jid,ctx.autorJid,ctx.autorNome||ctx.autorNumber);
  if(!player || player.metadata.banned || player.metadata.frozen) return null;

  const today=currentDayKey();

  // Primeiro sincroniza dados antigos. Isso evita prêmio duplicado no primeiro
  // restart após instalar esta correção.
  if(syncLegacyDailyClaim(ctx.jid,ctx.autorJid,player,today)) return null;

  // Esta é a trava real. Fica no SQLite e sobrevive a restart/update do SRC.
  if(!reserveDailyClaim(ctx.jid,ctx.autorJid,today)) return null;

  try {
    const lastBonusAt=Number(player.metadata.lastDailyBonusAt||0);
    const continued=lastBonusAt>0 && Date.now()-lastBonusAt < 48*60*60*1000;
    player.metadata.dailyStreak=continued?Math.min(30,(player.metadata.dailyStreak||0)+1):1;
    player.metadata.lastDailyBonus=today;
    player.metadata.lastDailyBonusAt=Date.now();
    touchPlayer(player);

    const streak=player.metadata.dailyStreak||1;
    const gold=DAILY_BY_STREAK[streak-1]||randInt(1500,2500);
    await addGold(null,player,gold,{reason:"daily_bonus",category:"daily",groupId:ctx.jid,save:false});
    logEvent({groupId:ctx.jid,playerId:ctx.autorJid,kind:"daily_bonus",data:{gold,streak}});
    await saveData({critical:true});

    const tag=mentionTag(ctx.autorJid);
    return {
      text:"🎁 DIÁRIO\n\n"+
        `${tag} passou na RAY CITY hoje\ne recebeu ${formatRayGold(gold)}.\n\n`+
        `Sequência: ${streak} dia(s).`,
      mentions:[ctx.autorJid],
    };
  } catch(e) {
    // Se o processamento realmente falhar, libera a reserva para não apagar
    // o prêmio do jogador naquele dia.
    releaseDailyClaim(ctx.jid,ctx.autorJid,today);
    return null;
  }
}
export { checkDailyBonus };
