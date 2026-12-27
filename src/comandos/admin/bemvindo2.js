import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { setBV2, removeBV2, hasBV2, getBV2 } from "../../banco/db.js";




export default {
  nome: "bemvindo2", aliases: ["welcome2", "bvfoto"], soGrupo: true,
  executar: async (ctx) => {
    const arg = (ctx.args[0] || "").toLowerCase();
    const resto = ctx.args.slice(1).join(" ");

    if (!arg) {
      const ativo = hasBV2(ctx.jid);
      return ctx.reply(__rmd_wrap(
        `╭── 🖼️ *BEM-VINDO 2 (foto)* ─╮\n` +
        `├› Status: ${ativo ? "✅ Ativo" : "❌ Inativo"}\n┃\n` +
        `├› ${ctx.prefixo}bemvindo2 1   ativar\n` +
        `├› ${ctx.prefixo}bemvindo2 0   desativar\n` +
        `┃\n` +
        `├› Legenda: ${ctx.prefixo}legendabv2 <texto>\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    if (arg === "0") {
      removeBV2(ctx.jid);
      return ctx.reply(__rmd_wrap("🩷 Boas-vindas (com foto) *desativadas*. ✅"));
    }
    if (arg === "1") {
      const atual = getBV2(ctx.jid);
      const msg = resto || atual?.mensagem ||
        "🩷 Bem-vindo(a) ao *#nomedogp#*, @#numero#! 🎉";
      setBV2(ctx.jid, msg, atual?.imagem_url || "");
      return ctx.reply(__rmd_wrap(
        `╭── 🖼️ *BEM-VINDO 2 ATIVO* ──╮\n┃\n├› ${msg}\n┃\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }
  },
};
