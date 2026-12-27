// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/admin/rpg/resetconta.js
//   !resetconta @pessoa — reseta a conta de RPG (irreversível)
// ════════════════════════════════════════════════════════

import { getOrCreateGroup } from "../../../rpg/services/groupService.js";
import { defaultPlayer } from "../../../rpg/services/playerService.js";
import { saveData } from "../../../rpg/services/persistenceService.js";
import { box } from "../../../rpg/utils/textLayout.js";
import { mentionTag } from "../../../rpg/utils/format.js";

export default {
  nome: "resetconta",
  aliases: ["resetarrpg"],
  soGrupo: true,
  executar: async (ctx) => {
    const alvo = ctx.getAlvo(ctx.args);
    if (!alvo) return ctx.reply(box("⚠️", "RESETAR CONTA", [`Use: ${ctx.prefixo}resetconta @pessoa`]));

    const group = await getOrCreateGroup(ctx.jid);
    group.players[alvo.jid] = defaultPlayer(alvo.jid, alvo.nome);
    await saveData({ critical: true });

    await ctx.replyMention(box("♻️", "CONTA RESETADA", [`A conta de RPG de ${mentionTag(alvo.jid)} foi resetada para o estado inicial.`]), [alvo.jid]);
  },
};
