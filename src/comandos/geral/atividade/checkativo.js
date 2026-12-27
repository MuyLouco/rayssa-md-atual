import { getAtividadeUsuario, getRankAtividade } from "../../../banco/db.js";
import { toJid } from "../../../ferramentas/utils.js";

const fmt = (n) => Number(n || 0).toLocaleString("pt-BR");

export default {
  nome: "checkativo",
  aliases: ["atividade", "minhasmsg"],
  soGrupo: true,
  executar: async (ctx) => {
    const alvo = ctx.getAlvo(ctx.args) || {
      numero: ctx.autorNumber,
      jid: ctx.autorJid,
      nome: ctx.autorNome,
      mention: [ctx.autorJid],
    };

    const a = getAtividadeUsuario(ctx.jid, alvo.numero);
    const rank = getRankAtividade(ctx.jid, 50);
    const pos = rank.findIndex((r) => String(r.number) === String(alvo.numero));
    const posicao = pos >= 0 ? `${pos + 1}°` : "—";

    const texto = [
      `𑁍༺ 📊 *CHECKATIVO* ༻𑁍`,
      ``,
      `╭┈ׅׄ┉ׅ━━━━━━━━━━━━━━╮`,
      `┃֪࣪𝆺᮫𝅥𑁍 ${posicao} @${alvo.numero}`,
      `┃֪࣪𝆺᮫𝅥𑁍 Total: *${fmt(a.total)}*`,
      `┃֪࣪𝆺᮫𝅥𑁍 💬 Mensagens: *${fmt(a.msg)}*`,
      `┃֪࣪𝆺᮫𝅥𑁍 ⚙️ Comandos: *${fmt(a.cmd)}*`,
      `┃֪࣪𝆺᮫𝅥𑁍 🎙️ Áudios: *${fmt(a.audio)}*`,
      `┃֪࣪𝆺᮫𝅥𑁍 🖼️ Figurinhas: *${fmt(a.fig)}*`,
      `┃֪࣪𝆺᮫𝅥𑁍 🎥 Vídeos: *${fmt(a.video)}*`,
      `╰┈ׅׄ┉ׅ━━━━━━━━━━━━━━╯`,
    ].join("\n");

    await ctx.conn.sendMessage(ctx.jid, {
      text: texto,
      mentions: [toJid(alvo.numero)],
    }, { quoted: ctx.msg });
  },
};
