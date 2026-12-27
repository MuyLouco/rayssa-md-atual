// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/admin/rpg/rmbanco.js
//   !rmbanco @pessoa <valor>
// ════════════════════════════════════════════════════════

import { resolveTargetPlayer, extractNumberArg } from "../../../rpg/utils/adminTarget.js";
import { saveData } from "../../../rpg/services/persistenceService.js";
import { box } from "../../../rpg/utils/textLayout.js";
import { formatGold, mentionTag } from "../../../rpg/utils/format.js";
import { clampInt } from "../../../rpg/utils/random.js";

export default {
  nome: "rmbanco",
  aliases: [],
  soGrupo: true,
  executar: async (ctx) => {
    const target = await resolveTargetPlayer(ctx);
    if (!target) return;
    const valor = extractNumberArg(ctx.args);
    if (!valor || valor <= 0) return ctx.reply(box("⚠️", "RMBANCO", [`Use: ${ctx.prefixo}rmbanco @pessoa <valor>`]));

    target.player.economy.bank = clampInt(target.player.economy.bank - valor, 0, 999_999_999);
    await saveData({ critical: true });

    await ctx.replyMention(
      box("🏦", "BANCO ATUALIZADO", [`${mentionTag(target.alvo.jid)} perdeu -${formatGold(valor)} Gold do Banco.`, `Banco atual: ${formatGold(target.player.economy.bank)} Gold.`]),
      [target.alvo.jid]
    );
  },
};
