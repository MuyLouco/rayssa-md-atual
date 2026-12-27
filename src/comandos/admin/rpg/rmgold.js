// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/admin/rpg/rmgold.js
//   !rmgold @pessoa <valor>
// ════════════════════════════════════════════════════════

import { resolveTargetPlayer, extractNumberArg } from "../../../rpg/utils/adminTarget.js";
import { removeGold } from "../../../rpg/services/financeService.js";
import { box } from "../../../rpg/utils/textLayout.js";
import { formatGold, mentionTag } from "../../../rpg/utils/format.js";

export default {
  nome: "rmgold",
  aliases: [],
  soGrupo: true,
  executar: async (ctx) => {
    const target = await resolveTargetPlayer(ctx);
    if (!target) return;
    const valor = extractNumberArg(ctx.args);
    if (!valor || valor <= 0) return ctx.reply(box("⚠️", "RMGOLD", [`Use: ${ctx.prefixo}rmgold @pessoa <valor>`]));

    const res = await removeGold(ctx, target.player, valor, { reason: "admin_rmgold", category: "admin", groupId: ctx.jid, allowPartial: true });
    await ctx.replyMention(box("💰", "GOLD REMOVIDO", [`${mentionTag(target.alvo.jid)} perdeu -${formatGold(res.applied)} Gold.`, `Carteira atual: ${formatGold(res.wallet)} Gold.`]), [target.alvo.jid]);
  },
};
