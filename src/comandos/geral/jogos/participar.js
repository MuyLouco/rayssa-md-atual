// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/jogos/participar.js
//   Entra em qualquer jogo local ativo no grupo.
// ════════════════════════════════════════════════════════
import { sessoesDoGrupo, setSessao, numero } from "../../../sistemas/jogos.js";

const TIPOS_LOCAIS = new Set(["charada", "emoji", "bandeira", "quiz"]);

export default {
  nome: "participar",
  aliases: ["entrar", "joinjogo"],
  soGrupo: true,
  executar: async (ctx) => {
    const gid = ctx.jid || ctx.from;
    const sessoes = sessoesDoGrupo(gid).filter(s => TIPOS_LOCAIS.has(s.tipo));
    if (!sessoes.length) return ctx.reply("ℹ️ Nenhum jogo ativo agora. Inicie com *!charada*, *!emoji*, *!bandeira* ou *!quiz*.");

    const autorN = ctx.autorNumber;
    const entrou = [];
    for (const s of sessoes) {
      const ja = (s.jogadores || []).some(j => numero(j.jid) === autorN || numero(j.num) === autorN);
      if (ja) continue;
      s.jogadores = s.jogadores || [];
      s.jogadores.push({ jid: ctx.autorJid, num: ctx.autorNumber });
      setSessao(gid, s.tipo, s);
      entrou.push(s.tipo);
    }
    if (!entrou.length) return ctx.reply("✅ Você já está em todos os jogos ativos.");
    return ctx.reply(`✅ @${ctx.autorNumber} entrou em: *${entrou.join(", ")}*`, { mentions: [ctx.autorJid] });
  },
};
