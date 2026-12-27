import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { getEnqueteAtiva, encerrarEnquete, getVotosEnquete } from "../../../banco/db.js";



export default {
  nome: "finalizarenquete", aliases: ["fechaenquete", "resultadoenquete", "encerrarenquete"], soGrupo: true,
  executar: async (ctx) => {
    if (!ctx.eAdminBot && !ctx.eAdminGrupo)
      return ctx.reply(__rmd_wrap("🩷 Apenas admins podem encerrar enquetes."));
    const enq = getEnqueteAtiva(ctx.jid);
    if (!enq) return ctx.reply(__rmd_wrap("🩷 Não há enquete ativa."));
    const opcoes = JSON.parse(enq.opcoes);
    const votos  = getVotosEnquete(enq.id);
    const total  = votos.reduce((s, r) => s + r.total, 0);
    encerrarEnquete(enq.id);
    const resultado = opcoes.map((o, i) => {
      const v   = votos.find(r => r.opcao === i);
      const qt  = v ? v.total : 0;
      const pct = total > 0 ? Math.round((qt/total)*100) : 0;
      const bar = "█".repeat(Math.round(pct/10)) + "░".repeat(10 - Math.round(pct/10));
      return `├› ${i+1}. *${o}*\n├› ${bar} ${qt}v (${pct}%)`;
    }).join("\n");
    await ctx.reply(__rmd_wrap(
      `╭── 📊 *RESULTADO DA ENQUETE* ╮\n` +
      `├› ❓ *${enq.pergunta}*\n┃\n` +
      `${resultado}\n┃\n` +
      `├› 🗳️ Total: ${total} voto(s)\n` +
      `╰┣━━━━━━━━━━━━━━╯`
    ));
  },
};
