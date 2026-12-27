// RAY CITY — resgate das missões diárias.

import { ensureRpgPlayer } from "../../../rpg/utils/guard.js";
import { claimDailyMissions } from "../../../rpg/services/missionService.js";
import { formatRayGold } from "../../../rpg/config/raycity.config.js";

export default {
  nome: "resgatar",
  aliases: ["recebermissao", "claim"],
  soGrupo: true,
  executar: async (ctx) => {
    const player = await ensureRpgPlayer(ctx);
    if (!player) return;

    const rewards = await claimDailyMissions(player, { groupId: ctx.jid });
    if (!rewards.length) {
      return ctx.reply("📭 RESGATAR\n\nVocê ainda não tem missão pronta para receber.");
    }

    const gold = rewards.reduce((sum, r) => sum + r.rewardGold, 0);
    const xp = rewards.reduce((sum, r) => sum + (r.rewardXp || 0), 0);
    const levelGold = rewards.reduce((sum,r)=>sum+(r.levelRewardGold||0),0);
    const newest = rewards.map(r=>r.xpResult?.newLevel||0).reduce((a,b)=>Math.max(a,b),0);
    const leveled = rewards.some(r=>r.xpResult?.leveledUp);
    let extra = `\n⭐ +${xp} XP`;
    if (leveled) {
      extra += `\n🎉 Você chegou ao Nível ${newest}!`;
      if(levelGold) extra += `\n🎁 Bônus de nível: ${formatRayGold(levelGold)}`;
    }
    return ctx.reply(
      "🎁 RESGATAR\n\n" +
      `${rewards.length} missão(ões) concluída(s).\n` +
      `Você GANHOU ${formatRayGold(gold)}.${extra}`
    );
  },
};
