import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { getEnqueteAtiva, votarEnquete } from "../../../banco/db.js";



export default {
  nome: "votar", aliases: ["vote", "v", "escolher"], soGrupo: true,
  executar: async (ctx) => {
    const enq = getEnqueteAtiva(ctx.jid);
    if (!enq) return ctx.reply(__rmd_wrap("🩷 Não há enquete ativa neste grupo."));
    const opcoes = JSON.parse(enq.opcoes);
    const num = parseInt(ctx.args[0]);
    if (!num || num < 1 || num > opcoes.length)
      return ctx.reply(__rmd_wrap(`🩷 Opção inválida. Escolha entre *1* e *${opcoes.length}*.`));
    votarEnquete(enq.id, ctx.autorNumber, num - 1);
    await ctx.reply(__rmd_wrap(
      `╭── 📊 *VOTO REGISTRADO* ────╮\n` +
      `├› ✅ Opção ${num}: *${opcoes[num-1]}*\n` +
      `╰┣━━━━━━━━━━━━━━╯`
    ));
  },
};
