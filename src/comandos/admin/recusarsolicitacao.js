import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { resolverAlvo, decidirSolicitacao, listarSolicitacoes } from "../../nucleo/eventos/solicitacao.js";
import { extractNumber } from "../../ferramentas/utils.js";

// Renomeado de admin/rc.js para liberar o alias !rc para o sistema de RPG (registro de jogador).
export default {
  nome: "recusarsolicitacao",
  aliases: ["reprovar", "negar", "rcsolic"],
  soGrupo: true,
  precisaBotAdmin: true,
  executar: async (ctx) => {
    const arg = ctx.args[0];
    if (arg && arg.toLowerCase() === "all") {
      const pendentes = await listarSolicitacoes(ctx.conn, ctx.jid);
      if (!pendentes.length) return ctx.reply(__rmd_wrap("🩷 Nenhuma solicitação pendente."));
      let n = 0;
      for (const j of pendentes) { try { await decidirSolicitacao(ctx.conn, ctx.jid, j, false); n++; } catch {} }
      return ctx.reply(__rmd_wrap(`🩷 *${n}* solicitação(ões) recusada(s). ❌`));
    }
    if (!arg) return ctx.reply(__rmd_wrap(`🩷 Use: ${ctx.prefixo}recusarsolicitacao <número|índice|all>`));
    const alvo = await resolverAlvo(ctx.conn, ctx.jid, arg);
    if (!alvo) return ctx.reply(__rmd_wrap("🩷 Solicitação não encontrada."));
    try {
      await decidirSolicitacao(ctx.conn, ctx.jid, alvo, false);
      return ctx.conn.sendMessage(ctx.jid, {
        text: __rmd_wrap(`🩷 Solicitação de @${extractNumber(alvo)} *recusada*. ❌`),
        mentions: [alvo],
      }, { quoted: ctx.msg });
    } catch {
      return ctx.reply(__rmd_wrap("🩷 Não consegui recusar."));
    }
  },
};
