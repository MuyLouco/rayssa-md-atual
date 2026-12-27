// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/rpg/estatisticas.js
//   !estatisticas — resumo de progresso e atividades
// ════════════════════════════════════════════════════════

import { ensureRpgPlayer } from "../../../rpg/utils/guard.js";
import { getOrCreatePlayer } from "../../../rpg/services/playerService.js";
import { box } from "../../../rpg/utils/textLayout.js";
import { formatGold, mentionTag } from "../../../rpg/utils/format.js";

export default {
  nome: "estatisticas",
  aliases: ["estatisticasrpg"],
  soGrupo: true,
  executar: async (ctx) => {
    const self = await ensureRpgPlayer(ctx);
    if (!self) return;

    let player = self;
    let jidAlvo = ctx.autorJid;
    const alvo = ctx.getAlvo(ctx.args);
    if (alvo && !alvo.isSelf) {
      player = await getOrCreatePlayer(ctx.jid, alvo.jid, alvo.nome);
      jidAlvo = alvo.jid;
    }

    const a = player.activities;
    const profession = player.profession || {};
    const linhas = [
      `💼 Trabalho: ${a.work.totalUses}x — total ${formatGold(a.work.totalGold)} Gold`,
      `⛏️ Mineração: ${a.mining.totalUses}x — total ${formatGold(a.mining.totalGold)} Gold`,
      `🎣 Pesca: ${a.fishing.totalUses}x — total ${formatGold(a.fishing.totalGold)} Gold`,
      `🪓 Lenha: ${a.woodcutting.totalUses}x — total ${formatGold(a.woodcutting.totalGold)} Gold`,
      `🧭 Explorações: ${a.explore?.totalUses || 0}x — total ${formatGold(a.explore?.totalGold || 0)} Gold`,
      null,
      `🧑‍💼 Expedientes profissionais: ${profession.totalShifts || 0}`,
      `💵 Ganhos de carreira: ${formatGold(profession.totalEarned || 0)} Gold`,
      `🎯 Missões resgatadas: ${player.missions?.totalClaimed || 0}`,
      null,
      `🔪 Roubos tentados: ${player.crime.robberiesAttempted}`,
      `✅ Roubos bem-sucedidos: ${player.crime.robberiesSuccess}`,
      `💰 Total roubado: ${formatGold(player.crime.totalStolen)} Gold`,
      null,
      `🛠️ Ferramentas quebradas: ${player.stats.toolsBroken}`,
      `🛒 Compras na loja: ${player.stats.shopPurchases}`,
      null,
      `📈 Lucro líquido total: ${formatGold(player.economy.netProfit)} Gold`,
    ];

    await ctx.replyMention(box("📊", `ESTATÍSTICAS — ${mentionTag(jidAlvo)}`, linhas), [jidAlvo]);
  },
};
