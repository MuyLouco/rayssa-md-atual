import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { setBV, removeBV, hasBV } from "../../banco/db.js";



export default {
  nome: "bv", aliases: ["boasvindas", "welcome", "entrada"], soGrupo: true,
  executar: async (ctx) => {
    const [op, ...resto] = ctx.args;
    if (!op) return ctx.reply(__rmd_wrap(
      `╭── 👋 *BOAS-VINDAS* ┣━━━━━━━━━━━━━━╮\n` +
      `├› Status: ${hasBV(ctx.jid) ? "✅ Ativo" : "❌ Inativo"}\n┃\n` +
      `├› ${ctx.prefixo}bv on [mensagem]\n` +
      `├› ${ctx.prefixo}bv off\n┃\n` +
      `├› _Vars: {{numero}} {{nome}}_\n` +
      `╰┣━━━━━━━━━━━━━━╯`
    ));
    if (op === "0") { removeBV(ctx.jid); return ctx.reply(__rmd_wrap("✅ Boas-vindas desativadas com sucesso.")); }
    if (op === "1") {
      const msg = resto.join(" ") || "🩷 Bem-vindo(a) ao grupo, @{{numero}}! 🎉";
      setBV(ctx.jid, msg);
      return ctx.reply(__rmd_wrap(`╭── 👋 *BOAS-VINDAS ATIVA* ──╮\n┃\n├› ${msg}\n┃\n╰┣━━━━━━━━━━━━━━╯`));
    }
  },
};
