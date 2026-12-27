import { resolveTargetPlayer } from "../../../rpg/utils/adminTarget.js";
import { saveData } from "../../../rpg/services/persistenceService.js";
import { box } from "../../../rpg/utils/textLayout.js";
import { mentionTag } from "../../../rpg/utils/format.js";

export default {
  nome: "resetbanco",
  aliases: [],
  soGrupo: true,
  executar: async (ctx) => {
    const target = await resolveTargetPlayer(ctx);
    if (!target) return;
    target.player.economy.bank = 0;
    await saveData({ critical: true });
    await ctx.replyMention(box("🏦", "BANCO ZERADO", [`O banco de ${mentionTag(target.alvo.jid)} foi zerado.`]), [target.alvo.jid]);
  },
};
