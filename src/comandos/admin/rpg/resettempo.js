import { box } from "../../../rpg/utils/textLayout.js";
import { ACTIVITY_LABELS, normalizeActivity, resetActivityCooldown } from "../../../rpg/services/rayCitySettingsService.js";

export default {
  nome: "resettempo",
  aliases: ["resetcooldownrpg"],
  soGrupo: true,
  executar: async (ctx) => {
    const activity = normalizeActivity(ctx.args[0]);
    if (!activity) return ctx.reply(box("⏱️", "RESETTEMPO", [`Use: ${ctx.prefixo}resettempo pescar`]));
    resetActivityCooldown(activity);
    await ctx.reply(box("⏱️", "TEMPO RESETADO", [`${ACTIVITY_LABELS[activity] || activity} voltou ao tempo padrão.`]));
  },
};
