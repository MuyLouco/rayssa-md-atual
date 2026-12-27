import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { addListaNegra, isListaNegra } from "../../banco/db.js";
import { toJid, extrairNumeros } from "../../ferramentas/utils.js";




export default {
  nome: "listanegra",
  aliases: ["addlistanegra", "addlistaban", "blacklist"],
  soGrupo: true,
  executar: async (ctx) => {
    const texto = ctx.args.join(" ").trim();
    let numeros = extrairNumeros(texto);

    if (!numeros.length) {
      const alvo = ctx.getAlvo(ctx.args);
      if (alvo) numeros = [alvo.numero];
    }

    if (!numeros.length)
      return ctx.reply(__rmd_wrap(
        `╭── ⚫ *LISTA NEGRA* ┣━━━━━━━━━━━━━━╮\n` +
        `├› Marque com @, responda a msg\n` +
        `├› ou informe o(s) número(s).\n` +
        `├› \n` +
        `├› Ex: ${ctx.prefixo}listanegra 556199999999 554866666666\n` +
        `├› Ex: ${ctx.prefixo}listanegra +55 61 9198-8502\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));

    const novos = [];
    const repetidos = [];
    for (const n of numeros) {
      if (isListaNegra(ctx.jid, n)) repetidos.push(n);
      else { addListaNegra(ctx.jid, n); novos.push(n); }
    }

    const linhas = [`╭── ⚫ *LISTA NEGRA* ┣━━━━━━━━━━━━━━╮`];
    if (novos.length) {
      linhas.push(`├› ✅ Adicionado(s) à lista negra:`);
      novos.forEach((n) => linhas.push(`├› 👤 @${n}`));
    }
    if (repetidos.length) {
      linhas.push(`├› ⚠️ Já estavam na lista:`);
      repetidos.forEach((n) => linhas.push(`├› 👤 @${n}`));
    }
    linhas.push(`├› `);
    linhas.push(`├› Se entrar(em) no grupo, serão`);
    linhas.push(`├› banido(s) automaticamente.`);
    linhas.push(`├› `);
    linhas.push(`├› 📋 Ver lista: ${ctx.prefixo}listaban`);
    linhas.push(`├› 🗑️ Remover: ${ctx.prefixo}rmlistaban`);
    linhas.push(`╰┣━━━━━━━━━━━━━━╯`);

    await ctx.conn.sendMessage(ctx.jid, {
      text: linhas.join("\n"),
      mentions: numeros.map(toJid),
    }, { quoted: ctx.msg });
  },
};
