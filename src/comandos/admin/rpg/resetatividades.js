import { resolveTargetPlayer } from "../../../rpg/utils/adminTarget.js";
import { saveData } from "../../../rpg/services/persistenceService.js";
import { box } from "../../../rpg/utils/textLayout.js";
import { mentionTag } from "../../../rpg/utils/format.js";

export default {
  nome: "resetatividades",
  aliases: ["resetcooldown"],
  soGrupo: true,
  executar: async (ctx) => {
    const target = await resolveTargetPlayer(ctx);
    if (!target) return;
    for (const state of Object.values(target.player.activities || {})) {
      if (state && typeof state === "object") {
        state.todayCount = 0;
        state.lastUsedAt = null;
      }
    }
    if (target.player.profession) {
      target.player.profession.todayCount = 0;
      target.player.profession.lastUsedAt = null;
    }
    await saveData({ critical: true });
    await ctx.replyMention(box("⏱️", "ATIVIDADES RESETADAS", [`Cooldowns e usos de ${mentionTag(target.alvo.jid)} foram liberados.`]), [target.alvo.jid]);
  },
};
