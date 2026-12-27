import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { listarSolicitacoes } from "../../nucleo/eventos/solicitacao.js";
import { extractNumber, toJid } from "../../ferramentas/utils.js";





export default {
  nome: "solicitacoes",
  aliases: ["solicitações", "pedidos", "listarsolicitacoes"],
  soGrupo: true,
  precisaBotAdmin: true,
  executar: async (ctx) => {
    const pendentes = await listarSolicitacoes(ctx.conn, ctx.jid);

    if (!pendentes.length) {
      return ctx.reply(__rmd_wrap(
        `╭── 🚪 *SOLICITAÇÕES* ┣━━━━━━━━━━━━━━╮\n` +
        `├› Nenhuma solicitação pendente. ✅\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    const mentions = [];
    const linhas = pendentes.map((j, i) => {
      const num = extractNumber(j);
      // preserva @lid — forçar @s.whatsapp.net quebra a marcação
      mentions.push(j.includes("@") ? j : toJid(num));
      return `├› *${i + 1}.* @${num}`;
    });

    const txt =
      `╭── 🚪 *SOLICITAÇÕES PENDENTES* ╮\n` +
      `${linhas.join("\n")}\n┃\n` +
      `├› ✅ Aceitar: ${ctx.prefixo}ac <número>\n` +
      `├› ❌ Recusar: ${ctx.prefixo}rc <número>\n` +
      `├› ✅ Aceitar todos: ${ctx.prefixo}ac all\n` +
      `├› ❌ Recusar todos: ${ctx.prefixo}rc all\n` +
      `├› _Ex: ${ctx.prefixo}ac 1 (aceita o 1º)_\n` +
      `╰┣━━━━━━━━━━━━━━╯`;

    return ctx.conn.sendMessage(ctx.jid, { text: __rmd_wrap(txt), mentions }, { quoted: ctx.msg });
  },
};
