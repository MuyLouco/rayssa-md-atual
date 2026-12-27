// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/rpg/depositar.js
//   !depositar <valor|tudo> — F2.001 §6
// ════════════════════════════════════════════════════════

import { ensureRpgPlayer, blockIfFrozen } from "../../../rpg/utils/guard.js";
import { deposit } from "../../../rpg/services/financeService.js";
import { box } from "../../../rpg/utils/textLayout.js";
import { formatRayGold } from "../../../rpg/config/raycity.config.js";

export default {
  nome: "depositar",
  aliases: ["dep"],
  soGrupo: true,
  executar: async (ctx) => {
    const player = await ensureRpgPlayer(ctx);
    if (!player) return;
    if (await blockIfFrozen(ctx, player)) return;

    const arg = (ctx.args[0] || "").toLowerCase();
    const valor = arg === "tudo" ? player.economy.wallet : parseInt(arg.replace(/\D/g, ""), 10);

    if (!valor || valor <= 0) {
      return ctx.reply(box("🏦", "DEPÓSITO", [`Use: ${ctx.prefixo}depositar <valor> ou ${ctx.prefixo}depositar tudo`]));
    }

    const result = await deposit(ctx, player, valor, { groupId: ctx.jid });
    if (!result.ok) {
      return ctx.reply(box("🏦", "DEPÓSITO", ["Você não tem esse valor disponível na Carteira."]));
    }

    await ctx.reply(
      box("🏦", "DEPÓSITO REALIZADO", [
        `Você depositou ${formatRayGold(valor)}.`,
        `Taxa do banco: ${formatRayGold(result.fee || 0)}.`,
        `Entrou na conta: ${formatRayGold(result.credited ?? valor)}.`,
        null,
        `Carteira: ${formatRayGold(result.wallet)}`,
        `Banco: ${formatRayGold(result.bank)}`,
      ])
    );
  },
};
