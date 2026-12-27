import { resolveTargetPlayer, extractNumberArg } from "../../../rpg/utils/adminTarget.js";
import { saveData } from "../../../rpg/services/persistenceService.js";
import { box } from "../../../rpg/utils/textLayout.js";
import { formatRayGold } from "../../../rpg/config/raycity.config.js";
import { mentionTag } from "../../../rpg/utils/format.js";

export default {
  nome: "setbanco",
  aliases: [],
  soGrupo: true,
  executar: async (ctx) => {
    const target = await resolveTargetPlayer(ctx);
    if (!target) return;
    const valor = extractNumberArg(ctx.args);
    if (valor === null || valor < 0) return ctx.reply(box("⚠️", "SETBANCO", [`Use: ${ctx.prefixo}setbanco @pessoa <valor>`]));
    target.player.economy.bank = valor;
    await saveData({ critical: true });
    await ctx.replyMention(box("🏦", "BANCO DEFINIDO", [`${mentionTag(target.alvo.jid)} ficou com ${formatRayGold(valor)} no banco.`]), [target.alvo.jid]);
  },
};
