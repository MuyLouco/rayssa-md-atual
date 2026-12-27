import { resolveTargetPlayer } from "../../../rpg/utils/adminTarget.js";
import { saveData } from "../../../rpg/services/persistenceService.js";
import { ensureRayCityState } from "../../../rpg/services/rayCityFatigueService.js";
import { box } from "../../../rpg/utils/textLayout.js";
import { mentionTag } from "../../../rpg/utils/format.js";

export default {
  nome: "resetcansaco",
  aliases: ["resetenergia", "resetfadiga"],
  soGrupo: true,
  executar: async (ctx) => {
    const target = await resolveTargetPlayer(ctx);
    if (!target) return;
    ensureRayCityState(target.player).energyPct = 100;
    await saveData({ critical: true });
    await ctx.replyMention(box("🍔", "CANSACO RESETADO", [`${mentionTag(target.alvo.jid)} descansou e ficou pronto pra City.`]), [target.alvo.jid]);
  },
};
