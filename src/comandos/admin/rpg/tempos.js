import { activitiesConfig } from "../../../rpg/config/activities.config.js";
import { professionConfig } from "../../../rpg/config/professions.config.js";
import { getActivityCooldown } from "../../../rpg/services/rayCitySettingsService.js";

export default {
  nome: "tempos",
  aliases: ["cooldowns", "temposrpg"],
  soGrupo: true,
  executar: async (ctx) => {
    const rows = [
      ["trabalhar", getActivityCooldown("profession", professionConfig.cooldownMinutes)],
      ["pescar", getActivityCooldown("fishing", activitiesConfig.fishing.cooldownMinutes)],
      ["minerar", getActivityCooldown("mining", activitiesConfig.mining.cooldownMinutes)],
      ["lenhar", getActivityCooldown("woodcutting", activitiesConfig.woodcutting.cooldownMinutes)],
      ["explorar", getActivityCooldown("explore", activitiesConfig.explore.cooldownMinutes)],
    ];
    let out = "╭─「 ⏱️ 𝗧𝗘𝗠𝗣𝗢𝗦 𝗥𝗔𝗬 𝗖𝗜𝗧𝗬 」─╮\n│\n";
    for (const [name, min] of rows) out += `│ ${name}: ${min} min\n`;
    out += "│\n";
    out += `│ Mudar: ${ctx.prefixo}settempo pescar 3\n`;
    out += "╰────────────────────╯";
    await ctx.reply(out);
  },
};
