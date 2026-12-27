import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { getRankAtividade, getAtividadeUsuario } from "../../../banco/db.js";
import { toJid } from "../../../ferramentas/utils.js";

const fmt = (n) => Number(n || 0).toLocaleString("pt-BR");

export default {
  nome: "rankativo",
  aliases: ["rank", "ranking", "topativos"],
  soGrupo: true,
  executar: async (ctx) => {
    let qtd = parseInt(ctx.args[0]);
    if (!qtd || isNaN(qtd)) qtd = 10;
    qtd = Math.min(50, Math.max(1, qtd));

    const rank = getRankAtividade(ctx.jid, qtd);
    if (!rank.length) return ctx.reply(__rmd_wrap("📋 Ainda não há atividade registrada neste grupo."));

    const blocos = rank.map((r, i) => {
      const det = getAtividadeUsuario(ctx.jid, r.number);
      return [
        `┃֪࣪𝆺᮫𝅥𑁍 ${i + 1}° @${r.number}`,
        `┃֪࣪𝆺᮫𝅥   💬 Mensagens: *${fmt(det.msg)}*`,
        `┃֪࣪𝆺᮫𝅥   ⚙️ Comandos: *${fmt(det.cmd)}*`,
        `┃֪࣪𝆺᮫𝅥   ✨ Total: *${fmt(det.total)}*`,
      ].join("\n");
    });

    const texto = [
      `𑁍༺ ⚡ *MAIS ATIVOS* ༻𑁍`,
      ``,
      `╭┈ׅׄ┉ׅ━━━━━━━━━━━━━━╮`,
      blocos.join("\n┃\n"),
      `╰┈ׅׄ┉ׅ━━━━━━━━━━━━━━╯`,
    ].join("\n");

    await ctx.conn.sendMessage(ctx.jid, {
      text: texto,
      mentions: rank.map((r) => toJid(r.number)),
    }, { quoted: ctx.msg });
  },
};
