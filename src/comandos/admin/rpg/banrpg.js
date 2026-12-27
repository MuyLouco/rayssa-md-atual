// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/admin/rpg/banrpg.js
//   !banrpg @pessoa [motivo]
// ════════════════════════════════════════════════════════

import { getOrCreatePlayer } from "../../../rpg/services/playerService.js";
import { saveData } from "../../../rpg/services/persistenceService.js";
import { box } from "../../../rpg/utils/textLayout.js";
import { mentionTag } from "../../../rpg/utils/format.js";

export default {
  nome: "banrpg",
  aliases: [],
  soGrupo: true,
  executar: async (ctx) => {
    const alvo = ctx.getAlvo(ctx.args);
    if (!alvo) return ctx.reply(box("⛔", "BANRPG", [`Use: ${ctx.prefixo}banrpg @pessoa [motivo]`]));

    const player = await getOrCreatePlayer(ctx.jid, alvo.jid, alvo.nome);
    const motivo = ctx.args.slice(1).join(" ") || null;
    player.metadata.banned = true;
    player.metadata.bannedReason = motivo;
    await saveData({ critical: true });

    await ctx.replyMention(box("⛔", "JOGADOR BLOQUEADO", [`${mentionTag(alvo.jid)} foi bloqueado do sistema de RPG.`, motivo ? `Motivo: ${motivo}` : null]), [alvo.jid]);
  },
};
