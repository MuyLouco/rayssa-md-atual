// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/jogos/bandeira.js
//   Adivinhe a bandeira (CloudPaniel).
// ════════════════════════════════════════════════════════
import { getSessao, setSessao, delSessao } from "../../../sistemas/jogos.js";
import { cpGet, enviarJogo } from "./_cloudpaniel.js";

export const TIPO = "bandeira";

const MANUAL =
`🚩 *ADIVINHA BANDEIRA*
• \`!bandeira\` — inicia o jogo
• Responda com o *número* (1-4) da opção
• Outros membros entram com \`!participar\``;

async function iniciar(ctx) {
  const gid = ctx.jid || ctx.from;
  if (getSessao(gid, TIPO)) return ctx.reply("⚠️ Já existe um jogo de *bandeira* ativo. Responda ou use *!participar*.");
  await ctx.reply("⏳ Buscando bandeira...");
  let data;
  try { data = await cpGet("bandeira/start"); }
  catch { return ctx.reply("❌ Erro de rede."); }
  if (!data?.ok) return ctx.reply(`❌ ${data?.error?.message || "Falha ao iniciar."}`);

  setSessao(gid, TIPO, {
    tipo: TIPO, idJogo: data.id,
    jogadores: [{ jid: ctx.autorJid, num: ctx.autorNumber }],
  });
  await enviarJogo(ctx, data, "ID da Bandeira");
}

export async function jogada(ctx, sess, texto) {
  if (sess.tipo !== TIPO) return false;
  const t = String(texto || "").trim();
  if (!/^[1-4]$|^[a-dA-D]$/.test(t)) return false;
  let data;
  try { data = await cpGet("bandeira/answer", { id: sess.idJogo, answer: t }); }
  catch { return false; }
  if (!data?.ok) return false;
  await ctx.reply(data.text || "✅ Resposta recebida!");
  if (data.finished || /acertou|errou|encerr|fim/i.test(data.text || "")) {
    delSessao(ctx.jid || ctx.from, TIPO);
  }
  return true;
}

export default {
  nome: "bandeira",
  aliases: ["adivinhabandeira"],
  soGrupo: true,
  manual: MANUAL,
  executar: async (ctx) => {
    if (ctx.args && ctx.args.length) return ctx.reply(MANUAL);
    return iniciar(ctx);
  },
};
