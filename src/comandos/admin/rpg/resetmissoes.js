import { resolveTargetPlayer } from "../../../rpg/utils/adminTarget.js";
import { saveData } from "../../../rpg/services/persistenceService.js";
import { box } from "../../../rpg/utils/textLayout.js";
import { mentionTag } from "../../../rpg/utils/format.js";

export default {
  nome: "resetmissoes",
  aliases: ["novasmissoes"],
  soGrupo: true,
  executar: async (ctx) => {
    const target = await resolveTargetPlayer(ctx);
    if (!target) return;
    target.player.missions ||= {};
    delete target.player.missions.daily;
    await saveData({ critical: true });
    await ctx.replyMention(box("🎯", "MISSÕES RESETADAS", [`${mentionTag(target.alvo.jid)} vai receber novas missões.`]), [target.alvo.jid]);
  },
};
