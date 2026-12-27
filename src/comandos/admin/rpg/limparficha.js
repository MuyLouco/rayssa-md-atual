// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/admin/rpg/limparficha.js
//   !limparficha @pessoa
// ════════════════════════════════════════════════════════

import { getOrCreatePlayer } from "../../../rpg/services/playerService.js";
import { saveData } from "../../../rpg/services/persistenceService.js";
import { box } from "../../../rpg/utils/textLayout.js";
import { mentionTag } from "../../../rpg/utils/format.js";

export default {
  nome: "limparficha",
  aliases: [],
  soGrupo: true,
  executar: async (ctx) => {
    const alvo = ctx.getAlvo(ctx.args);
    if (!alvo) return ctx.reply(box("🧹", "LIMPARFICHA", [`Use: ${ctx.prefixo}limparficha @pessoa`]));

    const player = await getOrCreatePlayer(ctx.jid, alvo.jid, alvo.nome);
    player.crime.occurrences = 0;
    player.crime.recognizedCount = 0;
    player.crime.status = "Limpa";
    await saveData({ critical: true });

    await ctx.replyMention(box("🧹", "FICHA LIMPA", [`A ficha criminal de ${mentionTag(alvo.jid)} foi zerada.`]), [alvo.jid]);
  },
};
