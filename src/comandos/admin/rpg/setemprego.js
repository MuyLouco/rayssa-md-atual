import { resolveTargetPlayer } from "../../../rpg/utils/adminTarget.js";
import { getProfession } from "../../../rpg/services/professionService.js";
import { saveData } from "../../../rpg/services/persistenceService.js";
import { box } from "../../../rpg/utils/textLayout.js";
import { mentionTag } from "../../../rpg/utils/format.js";

function lastWord(args) {
  return String(args[args.length - 1] || "").toLowerCase();
}

export default {
  nome: "setemprego",
  aliases: [],
  soGrupo: true,
  executar: async (ctx) => {
    const target = await resolveTargetPlayer(ctx);
    if (!target) return;
    const id = lastWord(ctx.args);
    const profession = getProfession(id);
    if (!profession) return ctx.reply(box("⚠️", "SETEMPREGO", [`Use: ${ctx.prefixo}setemprego @pessoa entregador`]));
    target.player.profession ||= {};
    Object.assign(target.player.profession, { id, todayCount: 0, lastUsedAt: null });
    await saveData({ critical: true });
    await ctx.replyMention(box("💼", "EMPREGO DEFINIDO", [`${mentionTag(target.alvo.jid)} agora trabalha como ${profession.name}.`]), [target.alvo.jid]);
  },
};
