// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/jogos/emoji.js
//   Adivinhe pelo emoji (CloudPaniel).
// ════════════════════════════════════════════════════════
import { getSessao, setSessao, delSessao } from "../../../sistemas/jogos.js";
import { cpGet, enviarJogo } from "./_cloudpaniel.js";

export const TIPO = "emoji";

const MANUAL =
`🎯 *ADIVINHA EMOJI*
• \`!emoji\` — inicia o jogo (mostra a enquete)
• Responda com o *número* (1-4) da opção
• Outros membros entram com \`!participar\``;

async function iniciar(ctx) {
  const gid = ctx.jid || ctx.from;
  if (getSessao(gid, TIPO)) return ctx.reply("⚠️ Já existe um jogo de *emoji* ativo. Responda ou use *!participar*.");
  await ctx.reply("⏳ Preparando jogo de emojis...");
  let data;
  try { data = await cpGet("emoji/start"); }
  catch { return ctx.reply("❌ Erro de rede ao iniciar o jogo de emojis."); }
  if (!data?.ok) return ctx.reply(`❌ ${data?.error?.message || "Falha ao iniciar."}`);

  setSessao(gid, TIPO, {
    tipo: TIPO, idJogo: data.id,
    jogadores: [{ jid: ctx.autorJid, num: ctx.autorNumber }],
  });
  await enviarJogo(ctx, data, "ID do Emoji");
}

export async function jogada(ctx, sess, texto) {
  if (sess.tipo !== TIPO) return false;
  const t = String(texto || "").trim();
  // só aceita 1-4 ou A-D
  if (!/^[1-4]$|^[a-dA-D]$/.test(t)) return false;
  let data;
  try { data = await cpGet("emoji/answer", { id: sess.idJogo, answer: t }); }
  catch { return false; }
  if (!data?.ok) return false;
  await ctx.reply(data.text || "✅ Resposta recebida!");
  if (data.finished || /acertou|errou|encerr|fim/i.test(data.text || "")) {
    delSessao(ctx.jid || ctx.from, TIPO);
  }
  return true;
}

export default {
  nome: "emoji",
  aliases: ["adivinhaemoji", "emojistart"],
  soGrupo: true,
  manual: MANUAL,
  executar: async (ctx) => {
    if (ctx.args && ctx.args.length) return ctx.reply(MANUAL);
    return iniciar(ctx);
  },
};
