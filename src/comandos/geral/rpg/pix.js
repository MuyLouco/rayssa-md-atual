// RAY CITY — Pix entre jogadores usando saldo do banco.

import { ensureRpgPlayer, blockIfFrozen } from "../../../rpg/utils/guard.js";
import { getOrCreatePlayer } from "../../../rpg/services/playerService.js";
import { saveData } from "../../../rpg/services/persistenceService.js";
import { formatRayGold, RAYCITY_BANK_FEES } from "../../../rpg/config/raycity.config.js";

export default {
  nome: "pix",
  aliases: ["transferirgold"],
  soGrupo: true,
  executar: async (ctx) => {
    const from = await ensureRpgPlayer(ctx);
    if (!from) return;
    if (await blockIfFrozen(ctx, from)) return;

    const alvo = ctx.getAlvo(ctx.args);
    const valorArg = ctx.args.find((arg) => /^\d/.test(String(arg)));
    const amount = parseInt(String(valorArg || "").replace(/\D/g, ""), 10);

    if (!alvo || alvo.isSelf || !amount || amount <= 0) {
      return ctx.reply(`🏦 PIX\n\nUse: ${ctx.prefixo}pix @pessoa 300`);
    }

    const fee = Math.floor(amount * RAYCITY_BANK_FEES.pixPct / 100);
    const total = amount + fee;
    if ((from.economy.bank || 0) < total) {
      return ctx.reply(`🏦 PIX\n\nVocê precisa ter ${formatRayGold(total)} no banco para fazer esse Pix.`);
    }

    const to = await getOrCreatePlayer(ctx.jid, alvo.jid, alvo.nome);
    from.economy.bank -= total;
    to.economy.bank += amount;
    from.economy.totalSpent += fee;
    from.economy.netProfit -= fee;
    await saveData({ critical: true });

    await ctx.replyMention(
      `🏦 PIX\n\nVocê enviou ${formatRayGold(amount)} para @${String(alvo.jid).split("@")[0]}.\n\nTaxa do Pix: ${formatRayGold(fee)}.`,
      [alvo.jid]
    );
  },
};
