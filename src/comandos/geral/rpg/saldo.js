// RAY CITY — saldo da economia RPG.

import { ensureRpgPlayer } from "../../../rpg/utils/guard.js";
import { formatRayGold } from "../../../rpg/config/raycity.config.js";

export default {
  nome: "saldorpg",
  aliases: ["gold", "goldrpg"],
  soGrupo: true,
  executar: async (ctx) => {
    const player = await ensureRpgPlayer(ctx);
    if (!player) return;
    const total = (player.economy.wallet || 0) + (player.economy.bank || 0);
    const out =
      "╭─「 💰 𝗦𝗔𝗟𝗗𝗢 」─╮\n" +
      "│\n" +
      "│ Carteira\n" +
      `│ ${formatRayGold(player.economy.wallet)}\n` +
      "│\n" +
      "│ Banco\n" +
      `│ ${formatRayGold(player.economy.bank)}\n` +
      "│\n" +
      "│ Total\n" +
      `│ ${formatRayGold(total)}\n` +
      "│\n" +
      "╰────────────────╯";
    await ctx.reply(out);
  },
};
