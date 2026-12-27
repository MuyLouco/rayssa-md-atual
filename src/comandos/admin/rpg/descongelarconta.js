// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/admin/rpg/descongelarconta.js
//   !descongelarconta @pessoa
// ════════════════════════════════════════════════════════

import { getOrCreatePlayer } from "../../../rpg/services/playerService.js";
import { saveData } from "../../../rpg/services/persistenceService.js";
import { box } from "../../../rpg/utils/textLayout.js";
import { mentionTag } from "../../../rpg/utils/format.js";

export default {
  nome: "descongelarconta",
  aliases: ["descongelar"],
  soGrupo: true,
  executar: async (ctx) => {
    const alvo = ctx.getAlvo(ctx.args);
    if (!alvo) return ctx.reply(box("🔥", "DESCONGELARCONTA", [`Use: ${ctx.prefixo}descongelarconta @pessoa`]));

    const player = await getOrCreatePlayer(ctx.jid, alvo.jid, alvo.nome);
    player.metadata.frozen = false;
    player.metadata.frozenReason = null;
    await saveData({ critical: true });

    await ctx.replyMention(box("🔥", "CONTA DESCONGELADA", [`A conta de ${mentionTag(alvo.jid)} voltou a funcionar normalmente.`]), [alvo.jid]);
  },
};
