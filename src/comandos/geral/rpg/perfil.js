import { ensureRpgPlayer } from "../../../rpg/utils/guard.js";
import { getOrCreatePlayer } from "../../../rpg/services/playerService.js";
import { PROFESSIONS } from "../../../rpg/config/professions.config.js";
import { ensureProfessionState } from "../../../rpg/services/professionService.js";
import { getCondition } from "../../../rpg/services/rayCityFatigueService.js";
import { RAYCITY_BACKPACKS, formatRayGold } from "../../../rpg/config/raycity.config.js";
import { getInventoryWeight } from "../../../rpg/services/rayCityInventoryService.js";
import { xpProgress } from "../../../rpg/services/xpService.js";
import { currentProperty } from "../../../rpg/services/propertyService.js";

function backpackInfo(player) {
  const key = player.inventory?.backpack || "inicial";
  return RAYCITY_BACKPACKS.find(b => b.key === key) || RAYCITY_BACKPACKS[0];
}

export default {
  nome: "perfil",
  aliases: ["perfilrpg", "meurpg"],
  soGrupo: true,
  executar: async (ctx) => {
    const self = await ensureRpgPlayer(ctx); if (!self) return;
    let player = self, jidAlvo = ctx.autorJid;
    const alvo = ctx.getAlvo(ctx.args);
    if (alvo && !alvo.isSelf) {
      player = await getOrCreatePlayer(ctx.jid, alvo.jid, alvo.nome);
      jidAlvo = alvo.jid;
    }

    const profState = ensureProfessionState(player);
    const profession = profState.id ? PROFESSIONS[profState.id] : null;
    const total = (player.economy.wallet || 0) + (player.economy.bank || 0);
    const bp = backpackInfo(player);
    const weight = getInventoryWeight(player).weight;
    const cond = getCondition(player);
    const xp = xpProgress(player);
    const prop = currentProperty(player);
    const num = String(jidAlvo).split("@")[0];

    const out = [
      `𑁍༺ 👤 *PERFIL RAY CITY* ༻𑁍`,
      ``,
      `@${num}`,
      ``,
      `Nível: *${xp.level}*`,
      `XP: *${xp.totalXp.toLocaleString("pt-BR")}*`,
      `Carteira: *${formatRayGold(player.economy.wallet)}*`,
      `Banco: *${formatRayGold(player.economy.bank)}*`,
      `Total: *${formatRayGold(total)}*`,
      ``,
      `Emprego: *${profession ? profession.name : "Sem emprego"}*`,
      `Imóvel: *${prop ? prop.name : "Sem imóvel"}*`,
      `Mochila: *${weight.toFixed(1)}kg / ${bp.capacityKg}kg*`,
      `Fome: *${cond.hungerPct}%*`,
      `Energia: *${cond.energyPct}%*`,
    ].join("\n");

    return ctx.replyMention(out, [jidAlvo]);
  },
};
