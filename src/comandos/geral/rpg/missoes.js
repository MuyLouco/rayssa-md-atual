import { ensureRpgPlayer } from "../../../rpg/utils/guard.js";
import { ensureMissionState, missionDefinition } from "../../../rpg/services/missionService.js";
import { boxSections, progressBar } from "../../../rpg/utils/textLayout.js";
import { formatRayGold } from "../../../rpg/config/raycity.config.js";

export default {
  nome: "missoes",
  aliases: ["missao", "tarefas", "quests"],
  soGrupo: true,
  executar: async (ctx) => {
    const player = await ensureRpgPlayer(ctx);
    if (!player) return;
    const state = ensureMissionState(player);
    const sections = state.daily.map((task) => {
      const def = missionDefinition(task.id);
      const done = task.progress >= def.goal;
      const status = task.claimed ? "✅ Resgatada" : done ? "🎁 Pronta para resgatar" : "⏳ Em andamento";
      return {
        emoji: def.emoji,
        titulo: def.title,
        linhas: [
          `${progressBar(task.progress, def.goal)} ${task.progress}/${def.goal}`,
          status,
          `Recompensa: ${formatRayGold(def.rewardGold)} • ⭐ ${def.rewardXp || 0} XP`,
        ],
      };
    });
    sections.push({ emoji: "🎁", titulo: "RESGATE", linhas: [`Use ${ctx.prefixo}resgatar`, "As missões mudam todos os dias."] });
    return ctx.reply(boxSections("🎯", "MISSÕES DIÁRIAS", sections));
  },
};
