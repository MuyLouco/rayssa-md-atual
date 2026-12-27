import { RAYCITY_SHOP_CATEGORIES, formatRayGold } from "../../../rpg/config/raycity.config.js";
import { getShopItemsWithPrices } from "../../../rpg/services/rayCitySettingsService.js";

function title(t) {
  return String(t).toUpperCase();
}

export default {
  nome: "precos",
  aliases: ["listaprecos", "precosrpg"],
  soGrupo: true,
  executar: async (ctx) => {
    let out = "╭─「 🏪 𝗣𝗥𝗘𝗖̧𝗢𝗦 𝗥𝗔𝗬 𝗖𝗜𝗧𝗬 」─╮\n│\n";
    for (const cat of RAYCITY_SHOP_CATEGORIES) {
      out += `│ 〔 ${cat.emoji} ${title(cat.title)} 〕\n`;
      for (const item of getShopItemsWithPrices(cat.items)) {
        out += `│ ${item.name} » ${formatRayGold(item.price)}\n`;
      }
      out += "│\n";
    }
    out += `│ Mudar: ${ctx.prefixo}setpreco acai 1200\n`;
    out += "╰────────────────────╯";
    await ctx.reply(out);
  },
};
