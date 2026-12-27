// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/rpg/rankroubo.js
//   !rankroubo — ranking de ladrões por total roubado
// ════════════════════════════════════════════════════════

import { ensureRpgPlayer } from "../../../rpg/utils/guard.js";
import { getOrCreateGroup } from "../../../rpg/services/groupService.js";
import { buildRanking } from "../../../rpg/services/rankingService.js";
import { box } from "../../../rpg/utils/textLayout.js";
import { formatGold, mentionTag } from "../../../rpg/utils/format.js";

export default {
  nome: "rankroubo",
  aliases: [],
  soGrupo: true,
  executar: async (ctx) => {
    const player = await ensureRpgPlayer(ctx);
    if (!player) return;

    const group = await getOrCreateGroup(ctx.jid);
    const top = buildRanking(group, "thief", 10).filter((p) => p.crime.totalStolen > 0);
    if (!top.length) return ctx.reply(box("🔪", "RANKING — ROUBO", ["Ainda não há roubos registrados neste grupo."]));

    const linhas = top.map(
      (p, i) => `${i + 1}. ${mentionTag(p.id)}: *${formatGold(p.crime.totalStolen)} Gold roubados*`
    );

    await ctx.replyMention(box("🔪", "RANKING — ROUBO", linhas), top.map((p) => p.id));
  },
};
