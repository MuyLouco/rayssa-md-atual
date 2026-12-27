// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/rpg/sacar.js
//   !sacar <valor|tudo> — F2.001 §6
// ════════════════════════════════════════════════════════

import { ensureRpgPlayer, blockIfFrozen } from "../../../rpg/utils/guard.js";
import { withdraw } from "../../../rpg/services/financeService.js";
import { box } from "../../../rpg/utils/textLayout.js";
import { formatRayGold } from "../../../rpg/config/raycity.config.js";

export default {
  nome: "sacar",
  aliases: [],
  soGrupo: true,
  executar: async (ctx) => {
    const player = await ensureRpgPlayer(ctx);
    if (!player) return;
    if (await blockIfFrozen(ctx, player)) return;

    const arg = (ctx.args[0] || "").toLowerCase();
    const valor = arg === "tudo" ? player.economy.bank : parseInt(arg.replace(/\D/g, ""), 10);

    if (!valor || valor <= 0) {
      return ctx.reply(box("🏦", "SAQUE", [`Use: ${ctx.prefixo}sacar <valor> ou ${ctx.prefixo}sacar tudo`]));
    }

    const result = await withdraw(ctx, player, valor, { groupId: ctx.jid });
    if (!result.ok) {
      return ctx.reply(box("🏦", "SAQUE", ["Você não tem esse valor disponível no Banco."]));
    }

    await ctx.reply(
      box("🏦", "SAQUE REALIZADO", [
        `Você sacou ${formatRayGold(valor)}.`,
        `Taxa de saque: ${formatRayGold(result.fee || 0)}.`,
        `Você recebeu: ${formatRayGold(result.received ?? valor)}.`,
        null,
        `Carteira: ${formatRayGold(result.wallet)}`,
        `Banco: ${formatRayGold(result.bank)}`,
      ])
    );
  },
};
