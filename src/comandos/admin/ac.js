import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { resolverAlvo, decidirSolicitacao, listarSolicitacoes } from "../../nucleo/eventos/solicitacao.js";
import { extractNumber, toJid } from "../../ferramentas/utils.js";





export default {
  nome: "ac",
  aliases: ["aceitarsolicitacao", "aprovar"],
  soGrupo: true,
  precisaBotAdmin: true,
  executar: async (ctx) => {
    const arg = ctx.args[0];

    // !ac all → aceita todos de uma vez
    if (arg && arg.toLowerCase() === "all") {
      const pendentes = await listarSolicitacoes(ctx.conn, ctx.jid);
      if (!pendentes.length) return ctx.reply(__rmd_wrap("🩷 Nenhuma solicitação pendente."));
      let aceitos = 0;
      for (const j of pendentes) {
        try { await decidirSolicitacao(ctx.conn, ctx.jid, j, true); aceitos++; } catch {}
      }
      return ctx.reply(__rmd_wrap(`🩷 *${aceitos}* solicitação(ões) aceita(s)! ✅🎉`));
    }

    if (!arg) return ctx.reply(__rmd_wrap(`🩷 Use: ${ctx.prefixo}ac <número ou índice>\nDica: ${ctx.prefixo}ac all aceita todos.\nVeja a lista com ${ctx.prefixo}solicitacoes`));

    const alvo = await resolverAlvo(ctx.conn, ctx.jid, arg);
    if (!alvo) return ctx.reply(__rmd_wrap("🩷 Solicitação não encontrada."));

    try {
      await decidirSolicitacao(ctx.conn, ctx.jid, alvo, true);
      const num = extractNumber(alvo);
      return ctx.conn.sendMessage(ctx.jid, {
        text: __rmd_wrap(`🩷 Solicitação de @${num} *aceita*! ✅\nBem-vindo(a) ao grupo. 🎉`),
        mentions: [alvo],
      }, { quoted: ctx.msg });
    } catch (e) {
      return ctx.reply(__rmd_wrap("🩷 Não consegui aceitar. Verifique se sou admin e se a solicitação ainda existe."));
    }
  },
};
