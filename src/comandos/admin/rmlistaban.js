import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { removeListaNegra, isListaNegra } from "../../banco/db.js";
import { toJid, extrairNumeros } from "../../ferramentas/utils.js";




export default {
  nome: "rmlistaban",
  aliases: ["rmlistanegra", "delistanegra", "removelistanegra"],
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
        `├› Ex: ${ctx.prefixo}rmlistaban 556199999999 554866666666\n` +
        `├› Ex: ${ctx.prefixo}rmlistaban +55 61 9198-8502\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));

    const removidos = [];
    const naoEncontrados = [];
    for (const n of numeros) {
      if (isListaNegra(ctx.jid, n)) { removeListaNegra(ctx.jid, n); removidos.push(n); }
      else naoEncontrados.push(n);
    }

    const linhas = [`╭── ⚫ *LISTA NEGRA* ┣━━━━━━━━━━━━━━╮`];
    if (removidos.length) {
      linhas.push(`├› ✅ Removido(s) da lista negra:`);
      removidos.forEach((n) => linhas.push(`├› 👤 @${n}`));
    }
    if (naoEncontrados.length) {
      linhas.push(`├› ⚠️ Não estavam na lista:`);
      naoEncontrados.forEach((n) => linhas.push(`├› 👤 @${n}`));
    }
    linhas.push(`╰┣━━━━━━━━━━━━━━╯`);

    await ctx.conn.sendMessage(ctx.jid, {
      text: linhas.join("\n"),
      mentions: numeros.map(toJid),
    }, { quoted: ctx.msg });
  },
};
