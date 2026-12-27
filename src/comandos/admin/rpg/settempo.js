import { box } from "../../../rpg/utils/textLayout.js";
import { ACTIVITY_LABELS, normalizeActivity, setActivityCooldown } from "../../../rpg/services/rayCitySettingsService.js";

export default {
  nome: "settempo",
  aliases: ["setcooldown", "mudartempo"],
  soGrupo: true,
  executar: async (ctx) => {
    const activity = normalizeActivity(ctx.args[0]);
    const minutes = Number(ctx.args[1]);
    if (!activity || !Number.isFinite(minutes) || minutes < 0) {
      return ctx.reply(box("⏱️", "SETTEMPO", [
        `Use: ${ctx.prefixo}settempo pescar 3`,
        `Use: ${ctx.prefixo}settempo minerar 4`,
        `Use: ${ctx.prefixo}settempo trabalhar 3`,
      ]));
    }
    const value = setActivityCooldown(activity, minutes);
    await ctx.reply(box("⏱️", "TEMPO ALTERADO", [
      `${ACTIVITY_LABELS[activity] || activity}`,
      `Novo tempo: ${value} minuto(s)`,
      null,
      `Já começa a funcionar nos próximos usos.`,
    ]));
  },
};
