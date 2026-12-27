import { resolveTargetPlayer } from "../../../rpg/utils/adminTarget.js";
import { saveData } from "../../../rpg/services/persistenceService.js";
import { box } from "../../../rpg/utils/textLayout.js";
import { mentionTag } from "../../../rpg/utils/format.js";

export default {
  nome: "removeremprego",
  aliases: [],
  soGrupo: true,
  executar: async (ctx) => {
    const target = await resolveTargetPlayer(ctx);
    if (!target) return;
    target.player.profession ||= {};
    target.player.profession.id = null;
    await saveData({ critical: true });
    await ctx.replyMention(box("💼", "EMPREGO REMOVIDO", [`${mentionTag(target.alvo.jid)} ficou sem emprego na City.`]), [target.alvo.jid]);
  },
};
