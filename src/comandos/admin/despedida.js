import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { setDesp, removeDesp, hasDesp } from "../../banco/db.js";



export default {
  nome: "despedida", aliases: ["saida", "bye", "tchaugrupo"], soGrupo: true,
  executar: async (ctx) => {
    const [op, ...resto] = ctx.args;
    if (!op) return ctx.reply(__rmd_wrap(
      `╭── 👋 *DESPEDIDA* ┣━━━━━━━━━━━━━━╮\n` +
      `├› Status: ${hasDesp(ctx.jid) ? "✅ Ativo" : "❌ Inativo"}\n┃\n` +
      `├› ${ctx.prefixo}despedida on [mensagem]\n` +
      `├› ${ctx.prefixo}despedida off\n┃\n` +
      `├› _Vars: {{numero}} {{nome}}_\n` +
      `╰┣━━━━━━━━━━━━━━╯`
    ));
    if (op === "0") { removeDesp(ctx.jid); return ctx.reply(__rmd_wrap("✅ Despedida desativada com sucesso.")); }
    if (op === "1") {
      const msg = resto.join(" ") || "🩷 Até logo, @{{numero}}! Sentiremos sua falta. 👋";
      setDesp(ctx.jid, msg);
      return ctx.reply(__rmd_wrap(`╭── 👋 *DESPEDIDA ATIVA* ────╮\n┃\n├› ${msg}\n┃\n╰┣━━━━━━━━━━━━━━╯`));
    }
  },
};
