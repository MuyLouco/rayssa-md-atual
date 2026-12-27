import { box } from "../../../rpg/utils/textLayout.js";
import { findShopItem, resetItemPrice, getItemPrice } from "../../../rpg/services/rayCitySettingsService.js";
import { formatRayGold } from "../../../rpg/config/raycity.config.js";

export default {
  nome: "resetpreco",
  aliases: ["precooriginal"],
  soGrupo: true,
  executar: async (ctx) => {
    const item = findShopItem(ctx.args.join(" "));
    if (!item) return ctx.reply(box("🏪", "RESETPRECO", [`Use: ${ctx.prefixo}resetpreco acai`]));
    resetItemPrice(item);
    await ctx.reply(box("🏪", "PREÇO RESETADO", [
      `${item.name}`,
      `Preço original: ${formatRayGold(getItemPrice(item))}`,
    ]));
  },
};
