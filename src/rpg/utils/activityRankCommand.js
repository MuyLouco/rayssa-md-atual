// ════════════════════════════════════════════════════════
//   RPG — utils/activityRankCommand.js
//   Builder compartilhado por !ranklenha, !rankmineracao,
//   !rankpesca e !rankroubo.
// ════════════════════════════════════════════════════════

import { ensureRpgPlayer } from "./guard.js";
import { getOrCreateGroup } from "../services/groupService.js";
import { buildActivityRanking } from "../services/rankingService.js";
import { box } from "./textLayout.js";
import { formatGold, mentionTag } from "./format.js";

function buildActivityRankCommand(activityKey, { emoji, title }) {
  return async (ctx) => {
    const player = await ensureRpgPlayer(ctx);
    if (!player) return;

    const group = await getOrCreateGroup(ctx.jid);
    const top = buildActivityRanking(group, activityKey, 10);
    if (!top.length) return ctx.reply(box(emoji, title, ["Ainda não há dados suficientes para gerar esse ranking."]));

    const linhas = top.map(
      (p, i) => `${i + 1}. ${mentionTag(p.id)}: *${formatGold(p.activities[activityKey].totalGold)} Gold*`
    );
    const mentions = top.map((p) => p.id);

    await ctx.replyMention(box(emoji, title, linhas), mentions);
  };
}

export { buildActivityRankCommand };
