import { ensureRpgPlayer } from "../../../rpg/utils/guard.js";
import { getOrCreateGroup } from "../../../rpg/services/groupService.js";
import { ensurePlayerShape } from "../../../rpg/services/playerService.js";
import { saveData } from "../../../rpg/services/persistenceService.js";
import { buildRanking } from "../../../rpg/services/rankingService.js";

export default {
  nome: "ranknivel", aliases: ["ranklevel", "rankxp"], soGrupo: true,
  executar: async (ctx) => {
    const self = await ensureRpgPlayer(ctx); if (!self) return;
    const group = await getOrCreateGroup(ctx.jid);
    let migrated = false;
    for (const p of Object.values(group.players || {})) {
      const before = Boolean(p.metadata?.xpMigrationV1);
      ensurePlayerShape(p, p.id, p.name);
      if (!before && p.metadata?.xpMigrationV1) migrated = true;
    }
    if (migrated) await saveData({ critical: true });
    const top = buildRanking(group, "level", 10);
    if (!top.length) return ctx.reply("📋 Ainda não há jogadores suficientes no ranking.");
    const mentions = top.map(p => p.id);
    const linhas = top.map((p, i) => `${i + 1}. @${String(p.id).split("@")[0]}: *Nível ${p.progression?.level || 1}, ${(p.progression?.totalXp || 0).toLocaleString("pt-BR")} XP*`);
    return ctx.replyMention(`𑁍༺ ⭐ *RANKING DE NÍVEL* ༻𑁍\n\n${linhas.join("\n")}`, mentions);
  }
};
