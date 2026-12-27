import { box } from "../../../rpg/utils/textLayout.js";
import { findShopItem, setItemPrice } from "../../../rpg/services/rayCitySettingsService.js";
import { formatRayGold } from "../../../rpg/config/raycity.config.js";

function parse(args) {
  const last = args[args.length - 1];
  const value = Number(String(last || "").replace(/\D/g, ""));
  const query = args.slice(0, -1).join(" ");
  return { query, value };
}

export default {
  nome: "setpreco",
  aliases: ["precoitem", "mudapreco"],
  soGrupo: true,
  executar: async (ctx) => {
    const { query, value } = parse(ctx.args);
    const item = findShopItem(query);
    if (!item || !Number.isFinite(value)) {
      return ctx.reply(box("🏪", "SETPRECO", [
        `Use: ${ctx.prefixo}setpreco acai 1200`,
        `Use: ${ctx.prefixo}setpreco vara bambu 5000`,
      ]));
    }
    const price = setItemPrice(item, value);
    await ctx.reply(box("🏪", "PREÇO ALTERADO", [
      `${item.name}`,
      `Novo preço: ${formatRayGold(price)}`,
      null,
      `A loja já vai mostrar esse valor.`,
    ]));
  },
};
