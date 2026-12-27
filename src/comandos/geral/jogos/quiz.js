// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/jogos/quiz.js
//   Quiz de perguntas (CloudPaniel). Categoria + rounds opcional.
// ════════════════════════════════════════════════════════
import { getSessao, setSessao, delSessao } from "../../../sistemas/jogos.js";
import { cpGet, enviarJogo } from "./_cloudpaniel.js";

export const TIPO = "quiz";

const MANUAL =
`📚 *QUIZ*
• \`!quiz\` — inicia o quiz (5 rodadas)
• \`!quiz <categoria> <rodadas>\` — personalizado
• Responda com o *número* (1-4) ou *letra* (A-D)
• Outros membros entram com \`!participar\``;

async function iniciar(ctx) {
  const gid = ctx.jid || ctx.from;
  if (getSessao(gid, TIPO)) return ctx.reply("⚠️ Já existe um *quiz* ativo. Responda ou use *!participar*.");
  const categoria = ctx.args?.[0] || "";
  const rounds    = ctx.args?.[1] || "5";

  await ctx.reply("⏳ Iniciando o Quiz...");
  let data;
  try { data = await cpGet("quiz/start", { categoria, rounds }); }
  catch { return ctx.reply("❌ Erro de rede."); }
  if (!data?.ok) return ctx.reply(`❌ ${data?.error?.message || "Falha ao iniciar."}`);

  setSessao(gid, TIPO, {
    tipo: TIPO, idJogo: data.id,
    jogadores: [{ jid: ctx.autorJid, num: ctx.autorNumber }],
  });
  await enviarJogo(ctx, data, "ID do Quiz");
}

export async function jogada(ctx, sess, texto) {
  if (sess.tipo !== TIPO) return false;
  const t = String(texto || "").trim();
  if (!/^[1-4]$|^[a-dA-D]$/.test(t)) return false;
  let data;
  try { data = await cpGet("quiz/answer", { id: sess.idJogo, answer: t }); }
  catch { return false; }
  if (!data?.ok) return false;
  await ctx.reply(data.text || "✅ Resposta processada!");
  if (data.finished || /quiz encerr|fim do quiz/i.test(data.text || "")) {
    delSessao(ctx.jid || ctx.from, TIPO);
  }
  return true;
}

export default [
  {
    nome: "quiz",
    aliases: ["quizstart"],
    soGrupo: true,
    manual: MANUAL,
    executar: async (ctx) => {
      // !quiz sem args = inicia padrão (não mostra manual; é jogo de escolha rápida)
      return iniciar(ctx);
    },
  },
  {
    nome: "ajudaquiz",
    aliases: ["quizajuda", "quizhelp"],
    executar: async (ctx) => ctx.reply(MANUAL),
  },
];
