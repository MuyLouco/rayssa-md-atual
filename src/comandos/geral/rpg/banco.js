// RAY CITY — banco.

import { ensureRpgPlayer } from "../../../rpg/utils/guard.js";
import { formatRayGold, RAYCITY_BANK_FEES } from "../../../rpg/config/raycity.config.js";
import { investedPrincipal } from "../../../rpg/services/investmentService.js";

export default {
  nome: "banco",
  aliases: ["bancorpg"],
  soGrupo: true,
  executar: async (ctx) => {
    const player = await ensureRpgPlayer(ctx);
    if (!player) return;
    const p = ctx.prefixo;
    const invested = investedPrincipal(player);
    const out =
      "╭─「 🏦 𝗕𝗔𝗡𝗖𝗢 」─╮\n" +
      "│\n" +
      `│ Carteira: ${formatRayGold(player.economy.wallet)}\n` +
      `│ Banco: ${formatRayGold(player.economy.bank)}\n` +
      `│ Investido: ${formatRayGold(invested)}\n` +
      "│\n" +
      "│ 1. Depositar\n" +
      `│ Taxa: ${RAYCITY_BANK_FEES.depositPct}%\n` +
      "│\n" +
      "│ 2. Sacar\n" +
      `│ Taxa: ${RAYCITY_BANK_FEES.withdrawPct}%\n` +
      "│\n" +
      "│ 3. Pix\n" +
      `│ Taxa: ${RAYCITY_BANK_FEES.pixPct}%\n` +
      "│\n" +
      "│ 4. Investimentos\n" +
      `│ ${p}investir\n` +
      `│ ${p}investimentos\n` +
      "│\n" +
      "│ Use:\n" +
      `│ ${p}depositar 1000\n` +
      `│ ${p}sacar 500\n` +
      `│ ${p}pix @pessoa 300\n` +
      "╰────────────────╯";
    await ctx.reply(out);
  },
};
