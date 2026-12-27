// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/admin/rpg/congelarconta.js
//   !congelarconta @pessoa [motivo]
// ════════════════════════════════════════════════════════

import { getOrCreatePlayer } from "../../../rpg/services/playerService.js";
import { saveData } from "../../../rpg/services/persistenceService.js";
import { box } from "../../../rpg/utils/textLayout.js";
import { mentionTag } from "../../../rpg/utils/format.js";

export default {
  nome: "congelarconta",
  aliases: ["congelar"],
  soGrupo: true,
  executar: async (ctx) => {
    const alvo = ctx.getAlvo(ctx.args);
    if (!alvo) return ctx.reply(box("🧊", "CONGELARCONTA", [`Use: ${ctx.prefixo}congelarconta @pessoa [motivo]`]));

    const player = await getOrCreatePlayer(ctx.jid, alvo.jid, alvo.nome);
    const motivo = ctx.args.slice(1).join(" ") || null;
    player.metadata.frozen = true;
    player.metadata.frozenReason = motivo;
    await saveData({ critical: true });

    await ctx.replyMention(box("🧊", "CONTA CONGELADA", [`A conta de ${mentionTag(alvo.jid)} foi congelada (comandos econômicos bloqueados).`, motivo ? `Motivo: ${motivo}` : null]), [alvo.jid]);
  },
};
