import { resolveTargetPlayer } from "../../../rpg/utils/adminTarget.js";
import { saveData } from "../../../rpg/services/persistenceService.js";
import { ensureRayInventory } from "../../../rpg/services/rayCityInventoryService.js";
import { box } from "../../../rpg/utils/textLayout.js";
import { mentionTag } from "../../../rpg/utils/format.js";

export default {
  nome: "limparinventario",
  aliases: [],
  soGrupo: true,
  executar: async (ctx) => {
    const target = await resolveTargetPlayer(ctx);
    if (!target) return;
    const inv = ensureRayInventory(target.player);
    inv.rayItems = {};
    await saveData({ critical: true });
    await ctx.replyMention(box("🎒", "INVENTÁRIO LIMPO", [`A mochila de ${mentionTag(target.alvo.jid)} foi limpa.`]), [target.alvo.jid]);
  },
};
