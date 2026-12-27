import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { setBV, removeBV, hasBV, getBV } from "../../banco/db.js";




export default {
  nome: "bemvindo", aliases: ["welcome1", "bemvindo1"], soGrupo: true,
  executar: async (ctx) => {
    const arg = (ctx.args[0] || "").toLowerCase();
    const resto = ctx.args.slice(1).join(" ");

    if (!arg) {
      const ativo = hasBV(ctx.jid);
      return ctx.reply(__rmd_wrap(
        `╭── 👋 *BEM-VINDO (texto)* ──╮\n` +
        `├› Status: ${ativo ? "✅ Ativo" : "❌ Inativo"}\n┃\n` +
        `├› ${ctx.prefixo}bemvindo 1   ativar\n` +
        `├› ${ctx.prefixo}bemvindo 0   desativar\n` +
        `┃\n` +
        `├› Legenda: ${ctx.prefixo}legendabv <texto>\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    if (arg === "0") {
      removeBV(ctx.jid);
      return ctx.reply(__rmd_wrap("🩷 Boas-vindas (texto) *desativadas*. ✅"));
    }
    if (arg === "1") {
      const atual = getBV(ctx.jid);
      const msg = resto || (atual?.mensagem) ||
        "🩷 Bem-vindo(a) ao grupo *#nomedogp#*, @#numero#! 🎉";
      setBV(ctx.jid, msg);
      return ctx.reply(__rmd_wrap(
        `╭── 👋 *BEM-VINDO ATIVO* ────╮\n┃\n├› ${msg}\n┃\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }
  },
};
