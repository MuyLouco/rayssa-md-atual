// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/jogos/simon.js
//   Mostra sequência, depois EDITA a mensagem para esconder.
//   Solo por padrão; mentions após começar viram convite (1 min).
// ════════════════════════════════════════════════════════
import { getSessao, setSessao, delSessao, tocar, criarConvite, ehParticipante } from "../../../sistemas/jogos.js";

const TIPO = "simon";
const DIFS = {
  facil:      { paleta: ["🔴","🟡","🟢","🔵","🟣"],               n: 5, ms: 1000, rotulo: "Fácil", tent: 5 },
  "fácil":    { paleta: ["🔴","🟡","🟢","🔵","🟣"],               n: 5, ms: 1000, rotulo: "Fácil", tent: 5 },
  medio:      { paleta: ["🔴","🟡","🟢","🔵","🟣","⚫"],          n: 6, ms: 1500, rotulo: "Médio", tent: 6 },
  "médio":    { paleta: ["🔴","🟡","🟢","🔵","🟣","⚫"],          n: 6, ms: 1500, rotulo: "Médio", tent: 6 },
  dificil:    { paleta: ["🔴","🟡","🟢","🔵","🟣","⚫","⚪"],     n: 7, ms: 2000, rotulo: "Difícil", tent: 8 },
  "difícil":  { paleta: ["🔴","🟡","🟢","🔵","🟣","⚫","⚪"],     n: 7, ms: 2000, rotulo: "Difícil", tent: 8 },
  impossivel: { paleta: ["🔴","🟡","🟢","🔵","🟣","⚫","⚪","🟤"],n: 8, ms: 2500, rotulo: "Impossível", tent: 10 },
  "impossível":{paleta: ["🔴","🟡","🟢","🔵","🟣","⚫","⚪","🟤"],n: 8, ms: 2500, rotulo: "Impossível", tent: 10 },
};

function semAcento(s){return String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();}
function gerarSeq(paleta, n){
  const out = [];
  for (let i=0;i<n;i++) out.push(paleta[Math.floor(Math.random()*paleta.length)]);
  return out;
}
function parseSeq(texto, paleta){
  return Array.from(String(texto||"").replace(/\s+/g,"")).filter(t => paleta.includes(t));
}

function ajuda(prefixo){
  return [
    `🎵 *SIMON SAYS*`,
    ``,
    `Memorize a sequência de cores e repita.`,
    `(As cores podem se repetir.)`,
    ``,
    `*Como usar:*`,
    `${prefixo}simon facil  (5 cores)`,
    `${prefixo}simon medio  (6 cores)`,
    `${prefixo}simon dificil  (7 cores)`,
    `${prefixo}simon impossivel  (8 cores)`,
    ``,
    `⚠️ As tentativas variam conforme a dificuldade. Erre todas e a sessão acaba.`,
    ``,
    `Alias: ${prefixo}genio`,
    `Jogada: envie a sequência de cores, sem prefixo.`,
    `Encerrar: ${prefixo}stopsimon (só participantes).`,
  ].join("\n");
}

async function mostrarSequencia(ctx, sess){
  const gid = ctx.jid || ctx.from;
  const sent = await ctx.conn.sendMessage(gid, {
    text: `🎵 *SIMON SAYS*\n\n🟢 Dificuldade: ${sess.cfg.rotulo}\n\n👀 Memorize a sequência:\n\n${sess.seq.join("")}`,
  }, { quoted: ctx.msg });
  setTimeout(async () => {
    try {
      await ctx.conn.sendMessage(gid, {
        text: `🎵 *SIMON SAYS*\n\n⌨️ *Sua vez!*\n\nRepita a sequência (${sess.cfg.n} cores).`,
        edit: sent.key,
      });
    } catch {
      await ctx.conn.sendMessage(gid, {
        text: `🎵 *SIMON SAYS*\n\n⌨️ *Sua vez!*\n\nRepita a sequência (${sess.cfg.n} cores).`,
      });
    }
  }, sess.cfg.ms + 200);
}

const startCmd = {
  nome: "simon",
  aliases: ["genio"],
  soGrupo: true,
  executar: async (ctx) => {
    const gid = ctx.jid || ctx.from;
    const arg = semAcento(ctx.args?.[0] || "");
    if (!arg) return ctx.reply(ajuda(ctx.prefixo));
    const cfg = DIFS[arg];
    if (!cfg) return ctx.reply(ajuda(ctx.prefixo));
    if (getSessao(gid, TIPO)) return ctx.reply(`🩷 Já há Simon em andamento. Use *${ctx.prefixo}stopsimon*.`);

    const sess = {
      tipo: TIPO, cfg,
      jogadores: [{ jid: ctx.autorJid, num: ctx.autorNumber }],
      seq: gerarSeq(cfg.paleta, cfg.n),
      tentativas: 0,
      maxTentativas: cfg.tent,
    };
    setSessao(gid, TIPO, sess);

    await ctx.conn.sendMessage(gid, {
      text: `🎵 *SIMON SAYS INICIADO*\n\n🎨 Cores:\n${cfg.paleta.join(" ")}\n\nMarque alguém para convidar (1 min) caso queira.`,
      mentions: [ctx.autorJid],
    }, { quoted: ctx.msg });
    await mostrarSequencia(ctx, sess);
  },
};

const stopCmd = {
  nome: "stopsimon",
  aliases: ["stopgenio"],
  soGrupo: true,
  executar: async (ctx) => {
    const gid = ctx.jid || ctx.from;
    const sess = getSessao(gid, TIPO);
    if (!sess) return ctx.reply("🩷 Não há Simon em andamento.");
    if (!ehParticipante(sess, ctx.autorJid)) return ctx.reply("❌ Você não participa desta partida.");
    delSessao(gid, TIPO);
    return ctx.reply(`🛑 Simon encerrado.\n\nTentativas usadas: ${sess.tentativas}/${sess.maxTentativas}\nSequência era: ${sess.seq.join("")}`);
  },
};

export async function jogada(ctx, sess, texto){
  if (sess.tipo !== TIPO) return false;
  const cores = parseSeq(texto, sess.cfg.paleta);
  if (!cores.length) return false;
  if (cores.length !== sess.cfg.n){
    await ctx.reply(`🩷 Envie *${sess.cfg.n}* cores.`);
    return true;
  }
  tocar(sess);
  const gid = ctx.jid || ctx.from;
  const ok = cores.every((c,i) => c === sess.seq[i]);
  if (ok){
    delSessao(gid, TIPO);
    await ctx.conn.sendMessage(gid, {
      text: `✅ *CORRETO!*\n\n🏆 @${ctx.autorNumber} memorizou a sequência.`,
      mentions: [ctx.autorJid],
    }, { quoted: ctx.msg });
    return true;
  }

  sess.tentativas++;
  const restantes = sess.maxTentativas - sess.tentativas;

  // Mostra posição a posição: ✅ acertou na posição, ❌ errou
  const feedback = cores.map((c,i) => c === sess.seq[i] ? "✅" : "❌").join(" ");
  const acertos = cores.filter((c,i) => c === sess.seq[i]).length;

  if (restantes <= 0){
    delSessao(gid, TIPO);
    await ctx.reply(
      `❌ *Sequência incorreta!*\n\n` +
      `Sua resposta: ${cores.join(" ")}\n` +
      `Resultado:    ${feedback}\n` +
      `🎯 Acertos: ${acertos}/${sess.cfg.n}\n\n` +
      `💀 *Tentativas esgotadas!* O jogo acabou.\n` +
      `A sequência correta era:\n${sess.seq.join("")}`
    );
    return true;
  }

  await ctx.reply(
    `❌ *Sequência incorreta!*\n\n` +
    `Sua resposta: ${cores.join(" ")}\n` +
    `Resultado:    ${feedback}\n` +
    `🎯 Acertos: ${acertos}/${sess.cfg.n}\n\n` +
    `🔁 Tentativas restantes: *${restantes}*`
  );
  return true;
}

export async function convidar(ctx, sess, mencionados){
  const gid = ctx.jid || ctx.from;
  const novos = mencionados.filter(j => !ehParticipante(sess, j));
  if (!novos.length) return;
  criarConvite(gid, TIPO, ctx.autorJid, novos, 60_000);
  await ctx.conn.sendMessage(gid, {
    text: `🎮 *CONVITE PARA SIMON SAYS*\n\n` + novos.map(j=>`@${j.split("@")[0]}`).join(", ") +
          `, @${ctx.autorNumber} está chamando vocês.\n\n⏳ 1 minuto: *sim* ou *não*`,
    mentions: [ctx.autorJid, ...novos],
  }, { quoted: ctx.msg });
}
export async function aceitarConvite(ctx){
  const gid = ctx.jid || ctx.from;
  const sess = getSessao(gid, TIPO);
  if (!sess) return;
  if (!ehParticipante(sess, ctx.autorJid)){
    sess.jogadores.push({ jid: ctx.autorJid, num: ctx.autorNumber });
    tocar(sess);
  }
  await ctx.reply(`✅ @${ctx.autorNumber} entrou na partida.`, { mentions: [ctx.autorJid] });
}
export async function recusarConvite(ctx){
  await ctx.reply(`❌ @${ctx.autorNumber} recusou o convite.`, { mentions: [ctx.autorJid] });
}

export default [startCmd, stopCmd];
