import { resolveTargetPlayer } from "../../../rpg/utils/adminTarget.js";
import { saveData } from "../../../rpg/services/persistenceService.js";
import { box } from "../../../rpg/utils/textLayout.js";
import { mentionTag } from "../../../rpg/utils/format.js";

export default {
  nome: "resetcarteira",
  aliases: ["resetgold"],
  soGrupo: true,
  executar: async (ctx) => {
    const target = await resolveTargetPlayer(ctx);
    if (!target) return;
    target.player.economy.wallet = 0;
    await saveData({ critical: true });
    await ctx.replyMention(box("💰", "CARTEIRA ZERADA", [`A carteira de ${mentionTag(target.alvo.jid)} foi zerada.`]), [target.alvo.jid]);
  },
};
