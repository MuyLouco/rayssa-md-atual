import { ensureRpgPlayer, blockIfFrozen } from "../../../rpg/utils/guard.js";
import { saveData } from "../../../rpg/services/persistenceService.js";
import { RAYCITY_FOODS, findRayCityShopItem } from "../../../rpg/config/raycity.config.js";
import { ensureRayInventory } from "../../../rpg/services/rayCityInventoryService.js";
import { restoreFatigue } from "../../../rpg/services/rayCityFatigueService.js";
import { noteRecovery,afterRpgAction } from "../../../rpg/services/tipService.js";

function findFood(args) {
  const item = findRayCityShopItem(args.join(" "));
  if (!item) return null;
  return RAYCITY_FOODS.find((food) => food.key === item.key) || null;
}

export default {
  nome: "usar",
  aliases: ["comer", "beber"],
  soGrupo: true,
  executar: async (ctx) => {
    const player = await ensureRpgPlayer(ctx);
    if (!player) return;
    if (await blockIfFrozen(ctx, player)) return;

    const food = findFood(ctx.args);
    if (!food) return ctx.reply(`🍔 USAR\n\nUse assim: ${ctx.prefixo}usar acai`);

    const inv = ensureRayInventory(player);
    const qty = inv.rayItems[food.key] || 0;
    if (qty <= 0) return ctx.reply(`🍔 USAR\n\nVocê não tem ${food.name} na mochila.`);

    inv.rayItems[food.key] = qty - 1;
    if (inv.rayItems[food.key] <= 0) delete inv.rayItems[food.key];
    const restored = restoreFatigue(player, food);
    await saveData({ critical: true });

    const hungerLine = restored.hunger > 0 ? `🍗 Fome +${restored.hunger}%` : "🍗 Fome já estava cheia.";
    const energyLine = restored.energy > 0 ? `⚡ Energia +${restored.energy}%` : "⚡ Energia já estava cheia.";
    let effectLine="";
    if(restored.effect?.type==="hunger_saver") effectLine=`\n🍗 Sua fome vai cair ${restored.effect.reductionPct}% mais devagar por ${Math.round((restored.effect.until-Date.now())/60000)} min.`;
    if(restored.effect?.type==="energy_saver") effectLine=`\n⚡ Sua energia vai gastar ${restored.effect.reductionPct}% mais devagar por ${Math.round((restored.effect.until-Date.now())/60000)} min.`;
    await ctx.reply(
      "🍔 RAY CITY\n\n" +
      `Você usou ${food.name}.\n` +
      `${hungerLine}\n${energyLine}${effectLine}`
    );
    if(restored.hunger>0)await noteRecovery(player,"hunger");
    if(restored.energy>0)await noteRecovery(player,"energy");
    const tips=await afterRpgAction(ctx,player,{context:"general"});
    if(tips.individual)await ctx.reply(`💡 ${tips.individual}`);
    if(tips.collective)await ctx.reply(tips.collective);
  },
};
