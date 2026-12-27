// RAY CITY — inventario/mochila.

import { ensureRpgPlayer } from "../../../rpg/utils/guard.js";
import {
  rayProgressBar,
} from "../../../rpg/config/raycity.config.js";
import { getBackpackInfo, getInventoryWeight } from "../../../rpg/services/rayCityInventoryService.js";

export default {
  nome: "inventario",
  aliases: ["inv", "mochila"],
  soGrupo: true,
  executar: async (ctx) => {
    const player = await ensureRpgPlayer(ctx);
    if (!player) return;

    const backpack = getBackpackInfo(player);
    const { rows, weight } = getInventoryWeight(player);
    const visibleRows = rows.length ? rows.slice(0, 15) : ["Mochila vazia."];
    const more = rows.length > 15 ? [`+${rows.length - 15} item(ns).`] : [];

    const overloaded = weight > backpack.capacityKg;
    const excess = Math.max(0, weight - backpack.capacityKg);
    const out =
      "╭─「 🎒 𝗠𝗢𝗖𝗛𝗜𝗟𝗔 」─╮\n" +
      "│\n" +
      `│ 🎒 ${backpack.name}\n` +
      `│ 📦 Capacidade: ${backpack.capacityKg}kg\n` +
      `│ ⚖️ Peso atual: ${weight.toFixed(1)}kg / ${backpack.capacityKg}kg\n` +
      `│ ${rayProgressBar(weight, backpack.capacityKg)}${overloaded ? `  ${Math.round((weight/backpack.capacityKg)*100)}%` : ""}\n` +
      (overloaded ? `│ ⚠️ Sobrecarregada: +${excess.toFixed(1)}kg\n` : "") +
      "│\n" +
      visibleRows.map((line) => `│ ${line}`).join("\n") +
      (more.length ? "\n" + more.map((line) => `│ ${line}`).join("\n") : "") +
      "\n│\n" +
      `├› 💰 ${ctx.prefixo}venderrecursos — vender coletas\n` +
      `├› ♻️ ${ctx.prefixo}reciclar — reciclar resíduos\n` +
      `├› 🍔 ${ctx.prefixo}usar <item> — usar alimento\n` +
      "╰────────────────╯";

    await ctx.reply(out);
  },
};
