import { ensureRpgPlayer } from "../../../rpg/utils/guard.js";
import { getOrCreateGroup } from "../../../rpg/services/groupService.js";
import { buildRanking } from "../../../rpg/services/rankingService.js";

const totalGold = (player) => (player.economy?.wallet || 0) + (player.economy?.bank || 0);
const fmt = (n) => Number(n || 0).toLocaleString("pt-BR");

export default {
  nome: "rankrpg",
  aliases: ["rankgold", "rankingrpg"],
  soGrupo: true,
  executar: async (ctx) => {
    ctx.args = [];
    const player = await ensureRpgPlayer(ctx);
    if (!player) return;

    const group = await getOrCreateGroup(ctx.jid);
    const top = buildRanking(group, "gold", 10);
    if (!top.length) return ctx.reply("📋 Ainda não há jogadores suficientes no ranking.");

    const mentions = top.map((p) => p.id);
    const blocos = top.map((p, i) => {
      const numero = String(p.id).split("@")[0];
      const nivel = p.progression?.level || 1;
      return [
        `┃֪࣪𝆺᮫𝅥𑁍 ${i + 1}° @${numero}`,
        `┃֪࣪𝆺᮫𝅥   💰 Gold: *${fmt(totalGold(p))}*`,
        `┃֪࣪𝆺᮫𝅥   ⭐ Nível: *${fmt(nivel)}*`,
      ].join("\n");
    });

    const texto = [
      `𑁍༺ 💎 *MAIORES FORTUNAS* ༻𑁍`,
      ``,
      `╭┈ׅׄ┉ׅ━━━━━━━━━━━━━━╮`,
      blocos.join("\n┃\n"),
      `╰┈ׅׄ┉ׅ━━━━━━━━━━━━━━╯`,
    ].join("\n");

    return ctx.replyMention(texto, mentions);
  },
};
