// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/admin/rpg/addgold.js
//   !addgold @pessoa <valor>
// ════════════════════════════════════════════════════════

import { resolveTargetPlayer, extractNumberArg } from "../../../rpg/utils/adminTarget.js";
import { addGold } from "../../../rpg/services/financeService.js";
import { box } from "../../../rpg/utils/textLayout.js";
import { formatGold, mentionTag } from "../../../rpg/utils/format.js";

export default {
  nome: "addgold",
  aliases: [],
  soGrupo: true,
  executar: async (ctx) => {
    const target = await resolveTargetPlayer(ctx);
    if (!target) return;
    const valor = extractNumberArg(ctx.args);
    if (!valor || valor <= 0) return ctx.reply(box("⚠️", "ADDGOLD", [`Use: ${ctx.prefixo}addgold @pessoa <valor>`]));

    const res = await addGold(ctx, target.player, valor, { reason: "admin_addgold", category: "admin", groupId: ctx.jid });
    await ctx.replyMention(box("💰", "GOLD ADICIONADO", [`${mentionTag(target.alvo.jid)} recebeu +${formatGold(res.applied)} Gold.`, `Carteira atual: ${formatGold(res.wallet)} Gold.`]), [target.alvo.jid]);
  },
};
