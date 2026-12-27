// ════════════════════════════════════════════════════════
//   RPG — utils/logsCommand.js
//   Builder compartilhado por !adminlogs, !moneylogs, !banklogs,
//   !roublogs e !shoplogs — leitura interna (F2.010 §40-44),
//   nunca enviados automaticamente ao grupo.
// ════════════════════════════════════════════════════════

import { getOrCreateGroup } from "../services/groupService.js";
import { box } from "./textLayout.js";
import { formatGold, mentionTag } from "./format.js";

function buildLogsCommand({ nome, aliases = [], title, emoji, filterKinds, filterTypes }) {
  return {
    nome,
    aliases,
    soGrupo: true,
    executar: async (ctx) => {
      const group = await getOrCreateGroup(ctx.jid);
      const limit = parseInt(ctx.args[0], 10) || 15;
      const logs = group.logs
        .filter((l) => !filterKinds || filterKinds.includes(l.kind))
        .filter((l) => !filterTypes || filterTypes.includes(l.type))
        .slice(0, Math.min(limit, 50));

      if (!logs.length) return ctx.reply(box(emoji, title, ["Nenhum registro encontrado ainda."]));

      const linhas = logs.map((l) => {
        const when = new Date(l.at).toLocaleString("pt-BR");
        const who = l.playerId ? mentionTag(l.playerId) : "—";
        const amount = l.amount != null ? ` — ${formatGold(l.amount)} Gold` : "";
        return `[${when}] ${who} • ${l.type || l.kind}${amount}`;
      });

      await ctx.reply(box(emoji, title, linhas));
    },
  };
}

export { buildLogsCommand };
