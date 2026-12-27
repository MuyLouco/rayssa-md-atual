import { resolveTargetPlayer, extractNumberArg } from "../../../rpg/utils/adminTarget.js";
import { saveData } from "../../../rpg/services/persistenceService.js";
import { RAYCITY_FOODS, findRayCityShopItem } from "../../../rpg/config/raycity.config.js";
import { ensureRayInventory } from "../../../rpg/services/rayCityInventoryService.js";
import { box } from "../../../rpg/utils/textLayout.js";
import { mentionTag } from "../../../rpg/utils/format.js";

function itemQuery(args) {
  return args.filter((a) => !/^@/.test(String(a)) && !/^\d+$/.test(String(a).replace(/\D/g, ""))).join(" ");
}

function quantity(args) {
  const last = Number(args[args.length - 1]);
  return Number.isInteger(last) && last > 0 ? Math.min(last, 999) : 1;
}

export default {
  nome: "tiraritem",
  aliases: [],
  soGrupo: true,
  executar: async (ctx) => {
    const target = await resolveTargetPlayer(ctx);
    if (!target) return;
    const item = findRayCityShopItem(itemQuery(ctx.args));
    const food = RAYCITY_FOODS.find((f) => f.key === item?.key);
    const qtd = quantity(ctx.args);
    if (!food) return ctx.reply(box("⚠️", "TIRARITEM", [`Use: ${ctx.prefixo}tiraritem @pessoa acai 1`]));
    const inv = ensureRayInventory(target.player);
    inv.rayItems[food.key] = Math.max(0, (inv.rayItems[food.key] || 0) - qtd);
    if (!inv.rayItems[food.key]) delete inv.rayItems[food.key];
    await saveData({ critical: true });
    await ctx.replyMention(box("🎒", "ITEM REMOVIDO", [`${mentionTag(target.alvo.jid)} perdeu ${qtd}x ${food.name}.`]), [target.alvo.jid]);
  },
};
