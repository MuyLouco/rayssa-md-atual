import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { addNota, getNota } from "../../../banco/db.js";



export default {
  nome: "salvarnota", aliases: ["addnota", "criarnota", "nota+"], soGrupo: true,
  executar: async (ctx) => {
    const txt = ctx.args.join(" ");
    if (!txt.includes("|")) return ctx.reply(__rmd_wrap(
      `🩷 Use: ${ctx.prefixo}salvarnota <titulo>|<conteudo>`
    ));
    const [titulo, ...resto] = txt.split("|");
    const conteudo = resto.join("|").trim();
    if (!titulo?.trim() || !conteudo) return ctx.reply(__rmd_wrap("🩷 Informe título e conteúdo."));
    addNota(ctx.jid, titulo.trim(), conteudo, ctx.autorNumber);
    await ctx.reply(__rmd_wrap(
      `╭── 📝 *NOTA SALVA* ┣━━━━━━━━━━━━━━╮\n` +
      `├› 📌 *${titulo.trim()}*\n` +
      `├› ✅ Salva com sucesso!\n` +
      `╰┣━━━━━━━━━━━━━━╯`
    ));
  },
};
