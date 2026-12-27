// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/admin/rpg/unbanrpg.js
//   !unbanrpg @pessoa
// ════════════════════════════════════════════════════════

import { getOrCreatePlayer } from "../../../rpg/services/playerService.js";
import { saveData } from "../../../rpg/services/persistenceService.js";
import { box } from "../../../rpg/utils/textLayout.js";
import { mentionTag } from "../../../rpg/utils/format.js";

export default {
  nome: "unbanrpg",
  aliases: [],
  soGrupo: true,
  executar: async (ctx) => {
    const alvo = ctx.getAlvo(ctx.args);
    if (!alvo) return ctx.reply(box("✅", "UNBANRPG", [`Use: ${ctx.prefixo}unbanrpg @pessoa`]));

    const player = await getOrCreatePlayer(ctx.jid, alvo.jid, alvo.nome);
    player.metadata.banned = false;
    player.metadata.bannedReason = null;
    await saveData({ critical: true });

    await ctx.replyMention(box("✅", "JOGADOR DESBLOQUEADO", [`${mentionTag(alvo.jid)} pode voltar a usar o sistema de RPG.`]), [alvo.jid]);
  },
};
