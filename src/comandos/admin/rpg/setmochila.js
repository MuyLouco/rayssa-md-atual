import { resolveTargetPlayer } from "../../../rpg/utils/adminTarget.js";
import { saveData } from "../../../rpg/services/persistenceService.js";
import { RAYCITY_BACKPACKS, findRayCityShopItem } from "../../../rpg/config/raycity.config.js";
import { ensureRayInventory } from "../../../rpg/services/rayCityInventoryService.js";
import { box } from "../../../rpg/utils/textLayout.js";
import { mentionTag } from "../../../rpg/utils/format.js";

function query(args) {
  return args.filter((a) => !/^@/.test(String(a))).join(" ");
}

export default {
  nome: "setmochila",
  aliases: ["darmochila"],
  soGrupo: true,
  executar: async (ctx) => {
    const target = await resolveTargetPlayer(ctx);
    if (!target) return;
    const item = findRayCityShopItem(query(ctx.args));
    const backpack = RAYCITY_BACKPACKS.find((b) => b.key === item?.key);
    if (!backpack) return ctx.reply(box("⚠️", "SETMOCHILA", [`Use: ${ctx.prefixo}setmochila @pessoa cargueira`]));
    ensureRayInventory(target.player).backpack = backpack.key;
    await saveData({ critical: true });
    await ctx.replyMention(box("🎒", "MOCHILA DEFINIDA", [`${mentionTag(target.alvo.jid)} recebeu ${backpack.name}.`]), [target.alvo.jid]);
  },
};
