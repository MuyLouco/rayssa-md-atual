// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/jogos/charada.js
//   Jogo de charadas (CloudPaniel). Quem usa !charada inicia
//   e entra automaticamente. Outros entram com !participar.
//   Respostas são detectadas SEM prefixo p/ participantes.
// ════════════════════════════════════════════════════════
import { getSessao, setSessao, delSessao } from "../../../sistemas/jogos.js";
import { cpGet, enviarJogo } from "./_cloudpaniel.js";

export const TIPO = "charada";

const MANUAL =
`🧠 *CHARADA*
• \`!charada\` — inicia uma charada nova
• Responda direto no chat (sem prefixo)
• Outros membros entram com \`!participar\`
• \`!desistir\` encerra a charada do grupo`;

async function iniciar(ctx) {
  const gid = ctx.jid || ctx.from;
  if (getSessao(gid, TIPO)) {
    return ctx.reply("⚠️ Já existe uma *charada* ativa neste grupo. Responda ou use *!participar*.");
  }
  await ctx.reply("⏳ Buscando charada...");
  let data;
  try { data = await cpGet("charada/start"); }
  catch { return ctx.reply("❌ Erro de rede ao iniciar a charada."); }
  if (!data?.ok) return ctx.reply(`❌ ${data?.error?.message || "Falha ao buscar a charada."}`);

  setSessao(gid, TIPO, {
    tipo: TIPO,
    idJogo: data.id,
    jogadores: [{ jid: ctx.autorJid, num: ctx.autorNumber }],
    iniciadoEm: Date.now(),
  });

  await enviarJogo(ctx, data, "ID da Charada");
}

// Chamado pelo filtro jogos_jogadas.js p/ msgs SEM prefixo.
// Retorna true quando trata a msg.
export async function jogada(ctx, sess, texto) {
  if (sess.tipo !== TIPO) return false;
  const t = String(texto || "").trim();
  // filtros p/ não capturar conversa qualquer
  if (!t) return false;
  if (t.length > 60) return false;            // resposta de charada é curta
  if (/^\p{Extended_Pictographic}+$/u.test(t)) return false; // só emojis = não
  if (/(https?:\/\/|www\.)/i.test(t)) return false;
  if (t.split(/\s+/).length > 6) return false;

  let data;
  try {
    data = await cpGet("charada/answer", { id: sess.idJogo, answer: t });
  } catch { return false; }
  if (!data?.ok) return false; // se API rejeitou (id inválido), ignora

  await ctx.reply(data.text || "✅ Resposta recebida!");
  // Se a API sinalizar fim, encerra sessão
  if (data.finished || data.fim || /acertou|encerr|fim de jogo/i.test(data.text || "")) {
    delSessao(ctx.jid || ctx.from, TIPO);
  }
  return true;
}

export default {
  nome: "charada",
  aliases: ["iniciarcharada"],
  soGrupo: true,
  manual: MANUAL,
  executar: async (ctx) => {
    if (ctx.args && ctx.args.length) return ctx.reply(MANUAL);
    return iniciar(ctx);
  },
};
