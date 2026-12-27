import { resolveTargetPlayer } from "../../../rpg/utils/adminTarget.js";
import { addTool } from "../../../rpg/services/toolService.js";
import { saveData } from "../../../rpg/services/persistenceService.js";
import { findRayCityShopItem } from "../../../rpg/config/raycity.config.js";
import { box } from "../../../rpg/utils/textLayout.js";
import { mentionTag } from "../../../rpg/utils/format.js";

function itemQuery(args) {
  return args.filter((a) => !/^@/.test(String(a))).join(" ");
}

export default {
  nome: "darequip",
  aliases: [],
  soGrupo: true,
  executar: async (ctx) => {
    const target = await resolveTargetPlayer(ctx);
    if (!target) return;
    const item = findRayCityShopItem(itemQuery(ctx.args));
    if (!item?.type || !item?.tier) return ctx.reply(box("⚠️", "DAREQUIP", [`Use: ${ctx.prefixo}darequip @pessoa vara fibra`]));
    addTool(target.player, item.type, item.tier);
    await saveData({ critical: true });
    await ctx.replyMention(box("🛠️", "EQUIPAMENTO ENTREGUE", [`${mentionTag(target.alvo.jid)} recebeu ${item.name}.`]), [target.alvo.jid]);
  },
};
