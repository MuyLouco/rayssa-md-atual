import { resolveTargetPlayer } from "../../../rpg/utils/adminTarget.js";
import { saveData } from "../../../rpg/services/persistenceService.js";
import { box } from "../../../rpg/utils/textLayout.js";
import { mentionTag } from "../../../rpg/utils/format.js";

const TYPE_BY_NAME = {
  vara: "fishingRod",
  pesca: "fishingRod",
  picareta: "pickaxe",
  mineracao: "pickaxe",
  mineração: "pickaxe",
  machado: "axe",
  lenha: "axe",
};

function typeFromArgs(args) {
  const text = args.join(" ").toLowerCase();
  return Object.entries(TYPE_BY_NAME).find(([k]) => text.includes(k))?.[1] || null;
}

export default {
  nome: "tirarequip",
  aliases: ["rmequip"],
  soGrupo: true,
  executar: async (ctx) => {
    const target = await resolveTargetPlayer(ctx);
    if (!target) return;
    const type = typeFromArgs(ctx.args);
    if (!type) return ctx.reply(box("⚠️", "TIRAREQUIP", [`Use: ${ctx.prefixo}tirarequip @pessoa vara`]));
    target.player.tools ||= { pickaxe: [], fishingRod: [], axe: [], equipped: { pickaxe: null, fishingRod: null, axe: null } };
    target.player.tools[type] = [];
    target.player.tools.equipped[type] = null;
    await saveData({ critical: true });
    await ctx.replyMention(box("🛠️", "EQUIPAMENTO REMOVIDO", [`Os equipamentos desse tipo foram removidos de ${mentionTag(target.alvo.jid)}.`]), [target.alvo.jid]);
  },
};
