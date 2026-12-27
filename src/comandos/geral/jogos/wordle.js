// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/jogos/wordle.js
//   Regras: jogadas SEM prefixo, esconde a palavra digitada
//   (só mostra cores), convite via menção (1 min).
// ════════════════════════════════════════════════════════
import { getSessao, setSessao, delSessao, tocar, criarConvite, ehParticipante, numero } from "../../../sistemas/jogos.js";
import { sortearPalavra } from "./_palavras.js";

const TIPO = "wordle";
const DIFS = {
  facil: 4, "fácil": 4,
  medio: 5, "médio": 5,
  dificil: 6, "difícil": 6,
  impossivel: 7, "impossível": 7,
};
const ROTULO = { 4: "Fácil", 5: "Médio", 6: "Difícil", 7: "Impossível" };
const TENT = 6;

function semAcento(s){return String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();}

function avaliar(palavra, tent) {
  const p = palavra.split(""), t = tent.split("");
  const res = Array(t.length).fill("🟥");
  const usados = Array(p.length).fill(false);
  for (let i = 0; i < t.length; i++) if (t[i] === p[i]) { res[i] = "🟩"; usados[i] = true; }
  for (let i = 0; i < t.length; i++) {
    if (res[i] === "🟩") continue;
    for (let j = 0; j < p.length; j++) if (!usados[j] && t[i] === p[j]) { res[i] = "🟨"; usados[j] = true; break; }
  }
  return res.join("");
}

function ajuda(prefixo, tam) {
  return [
    `🟩 *WORDLE*`,
    ``,
    `Adivinhe a palavra secreta.`,
    `🟩 letra certa no lugar certo`,
    `🟨 letra existe, mas em outra posição`,
    `🟥 letra não existe`,
    ``,
    `*Como usar:*`,
    `${prefixo}wordle facil  (4 letras)`,
    `${prefixo}wordle medio  (5 letras)`,
    `${prefixo}wordle dificil  (6 letras)`,
    `${prefixo}wordle impossivel  (7 letras)`,
    ``,
    `Aliases: ${prefixo}wrd · ${prefixo}wld`,
    `Encerrar: ${prefixo}stopwordle (só participantes)`,
    `Multiplayer: marque pessoas após começar (1 min p/ aceitar).`,
  ].join("\n");
}

function cabecalho(sess) {
  return [
    `🟩 *WORDLE • ${ROTULO[sess.tamanho] || sess.tamanho}*`,
    `📏 ${sess.tamanho} letras`,
    `❤️ ${sess.historico.length}/${TENT} tentativas`,
  ].join("\n");
}

function render(sess) {
  const linhas = sess.historico.map(h => h.cores).join("\n");
  return `${cabecalho(sess)}\n\n${linhas || "—"}`;
}

const startCmd = {
  nome: "wordle",
  aliases: ["wrd", "wld"],
  soGrupo: true,
  executar: async (ctx) => {
    const gid = ctx.jid || ctx.from;
    const arg = semAcento(ctx.args?.[0] || "");
    if (!arg) return ctx.reply(ajuda(ctx.prefixo, null));
    const tam = DIFS[arg];
    if (!tam) return ctx.reply(ajuda(ctx.prefixo, null));
    if (getSessao(gid, TIPO)) return ctx.reply(`🩷 Já existe Wordle em andamento aqui. Use *${ctx.prefixo}stopwordle*.`);

    const [palavra] = sortearPalavra(tam);
    const sess = {
      tipo: TIPO,
      dif: ROTULO[tam],
      tamanho: tam,
      palavra: semAcento(palavra),
      jogadores: [{ jid: ctx.autorJid, num: ctx.autorNumber }],
      vez: 0,
      historico: [],
    };
    setSessao(gid, TIPO, sess);

    await ctx.conn.sendMessage(gid, {
      text:
        `🟩 *WORDLE INICIADO*\n\n` +
        `🟢 Dificuldade: ${ROTULO[tam]}\n` +
        `📏 Palavra: ${tam} letras\n` +
        `❤️ Tentativas: ${TENT}\n\n` +
        `*Como jogar (sem prefixo):*\n` +
        `🟩 letra certa no lugar certo\n` +
        `🟨 letra existe em outra posição\n` +
        `🟥 letra não existe\n\n` +
        `Envie uma palavra com ${tam} letras.\n` +
        `_Marque pessoas para convidar (1 min p/ aceitar)._`,
      mentions: [ctx.autorJid],
    }, { quoted: ctx.msg });
  },
};

const stopCmd = {
  nome: "stopwordle",
  aliases: ["stopwrd", "stopwld"],
  soGrupo: true,
  executar: async (ctx) => {
    const gid = ctx.jid || ctx.from;
    const sess = getSessao(gid, TIPO);
    if (!sess) return ctx.reply("🩷 Não há Wordle em andamento.");
    if (!ehParticipante(sess, ctx.autorJid)) return ctx.reply("❌ Você não participa desta partida.");
    delSessao(gid, TIPO);
    return ctx.reply(`🛑 *WORDLE ENCERRADO*\n\nA partida foi finalizada por @${ctx.autorNumber}.\n\nA palavra era: *${sess.palavra.toUpperCase()}*`, { mentions: [ctx.autorJid] });
  },
};

// ── Hooks pro filtro ───────────────────────────────────
export async function jogada(ctx, sess, texto) {
  if (sess.tipo !== TIPO) return false;
  const tent = semAcento(texto);
  if (!/^[a-z]+$/.test(tent)) return false;
  if (tent.length !== sess.tamanho) {
    await ctx.reply(`🩷 Envie uma palavra de *${sess.tamanho}* letras.`);
    return true;
  }
  const atual = sess.jogadores[sess.vez % sess.jogadores.length];
  if (sess.jogadores.length > 1 && numero(atual.jid) !== numero(ctx.autorJid)) {
    await ctx.reply(`⚠️ Não é sua vez, @${ctx.autorNumber}.\n\n🎮 Atualmente é a vez de @${atual.num}.`, { mentions: [ctx.autorJid, atual.jid] });
    return true;
  }
  const gid = ctx.jid || ctx.from;
  const cores = avaliar(sess.palavra, tent);
  sess.historico.push({ cores });
  tocar(sess);

  if (tent === sess.palavra) {
    delSessao(gid, TIPO);
    await ctx.conn.sendMessage(gid, {
      text: `${cabecalho(sess)}\n\n${sess.historico.map(h=>h.cores).join("\n")}\n\n🎉 *Palavra encontrada!*\n🏆 @${ctx.autorNumber}`,
      mentions: [ctx.autorJid],
    }, { quoted: ctx.msg });
    return true;
  }
  if (sess.historico.length >= TENT) {
    delSessao(gid, TIPO);
    await ctx.reply(`💀 *FIM DE JOGO*\n\nA palavra era:\n*${sess.palavra.toUpperCase()}*\n\nMais sorte na próxima.`);
    return true;
  }
  sess.vez = (sess.vez + 1) % sess.jogadores.length;
  const prox = sess.jogadores[sess.vez];
  await ctx.conn.sendMessage(gid, {
    text: render(sess) + (sess.jogadores.length > 1 ? `\n\n🎮 Vez de @${prox.num}` : ``),
    mentions: sess.jogadores.length > 1 ? [prox.jid] : [],
  }, { quoted: ctx.msg });
  return true;
}

export async function convidar(ctx, sess, mencionados) {
  const gid = ctx.jid || ctx.from;
  const novos = mencionados.filter(j => !ehParticipante(sess, j));
  if (!novos.length) return;
  criarConvite(gid, TIPO, ctx.autorJid, novos, 60_000);
  await ctx.conn.sendMessage(gid, {
    text:
      `🎮 *CONVITE WORDLE*\n\n` +
      novos.map(j => `@${j.split("@")[0]}`).join(", ") +
      `, @${ctx.autorNumber} está chamando vocês para jogar.\n\n` +
      `⏳ Respondam em 1 minuto: *sim* ou *não*`,
    mentions: [ctx.autorJid, ...novos],
  }, { quoted: ctx.msg });
}

export async function aceitarConvite(ctx, convite) {
  const gid = ctx.jid || ctx.from;
  const sess = getSessao(gid, TIPO);
  if (!sess) return;
  if (!ehParticipante(sess, ctx.autorJid)) {
    sess.jogadores.push({ jid: ctx.autorJid, num: ctx.autorNumber });
    tocar(sess);
  }
  await ctx.reply(`✅ @${ctx.autorNumber} entrou na partida.`, { mentions: [ctx.autorJid] });
}

export async function recusarConvite(ctx) {
  await ctx.reply(`❌ @${ctx.autorNumber} recusou o convite.`, { mentions: [ctx.autorJid] });
}

export default [startCmd, stopCmd];
