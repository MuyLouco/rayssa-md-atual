// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/jogos/mastermind.js
//   Regras: sem cores repetidas no segredo nem na tentativa.
//   Mostra a tentativa enviada e só a contagem de acertos
//   (sem dizer quais nem posições). Jogadas SEM prefixo.
// ════════════════════════════════════════════════════════
import { getSessao, setSessao, delSessao, tocar, criarConvite, ehParticipante, numero } from "../../../sistemas/jogos.js";

const TIPO = "mastermind";
const PALETA = ["🔴","🟡","🟢","🔵","🟣","⚫","⚪"];
const DIFS = {
  facil:      { pos: 4, max: 6,  cores: 4 },
  "fácil":    { pos: 4, max: 6,  cores: 4 },
  medio:      { pos: 5, max: 7,  cores: 5 },
  "médio":    { pos: 5, max: 7,  cores: 5 },
  dificil:    { pos: 6, max: 8,  cores: 6 },
  "difícil":  { pos: 6, max: 8,  cores: 6 },
  impossivel: { pos: 7, max: 10, cores: 7 },
  "impossível":{pos: 7, max: 10, cores: 7 },
};
const ROTULO = { 4: "Fácil", 5: "Médio", 6: "Difícil", 7: "Impossível" };

function semAcento(s){return String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();}

function sortearSegredo(cores, pos) {
  const dispon = PALETA.slice(0, cores);
  const out = [];
  while (out.length < pos) {
    const i = Math.floor(Math.random() * dispon.length);
    out.push(dispon.splice(i, 1)[0]);
  }
  return out;
}

function parseTentativa(texto) {
  // split por gráficos: cada bolinha é um codepoint composto. Usamos Array.from.
  return Array.from(String(texto||"").replace(/\s+/g,"")).filter(t => PALETA.includes(t));
}

function ajuda(prefixo) {
  return [
    `🔐 *MASTERMIND*`,
    ``,
    `Descubra a sequência secreta de cores.`,
    `• Não existe cor repetida na sequência.`,
    `• Você também não pode repetir cores.`,
    `• O bot diz quantas você acertou na posição certa e quantas só na cor.`,
    ``,
    `*Como usar:*`,
    `${prefixo}mastermind facil  (4 cores, 6 tentativas)`,
    `${prefixo}mastermind medio  (5 cores, 7 tentativas)`,
    `${prefixo}mastermind dificil  (6 cores, 8 tentativas)`,
    `${prefixo}mastermind impossivel  (7 cores, 10 tentativas)`,
    ``,
    `Alias: ${prefixo}mm`,
    `Encerrar: ${prefixo}stopmastermind (só participantes)`,
  ].join("\n");
}

const startCmd = {
  nome: "mastermind",
  aliases: ["mm"],
  soGrupo: true,
  executar: async (ctx) => {
    const gid = ctx.jid || ctx.from;
    const arg = semAcento(ctx.args?.[0] || "");
    if (!arg) return ctx.reply(ajuda(ctx.prefixo));
    const cfg = DIFS[arg];
    if (!cfg) return ctx.reply(ajuda(ctx.prefixo));
    if (getSessao(gid, TIPO)) return ctx.reply(`🩷 Já existe Mastermind em andamento. Use *${ctx.prefixo}stopmm*.`);

    const segredo = sortearSegredo(cfg.cores, cfg.pos);
    const sess = {
      tipo: TIPO, dif: arg, cfg, segredo,
      jogadores: [{ jid: ctx.autorJid, num: ctx.autorNumber }],
      vez: 0,
      historico: [],
    };
    setSessao(gid, TIPO, sess);

    await ctx.conn.sendMessage(gid, {
      text:
        `🔐 *MASTERMIND INICIADO*\n\n` +
        `🟢 Dificuldade: ${ROTULO[cfg.pos] || cfg.pos}\n` +
        `📏 Sequência: ${cfg.pos} cores\n` +
        `❤️ Tentativas: ${cfg.max}\n\n` +
        `🎨 *Cores disponíveis:*\n${PALETA.slice(0, cfg.cores).join(" ")}\n\n` +
        `*Como jogar:*\n• Sem cores repetidas.\n• Envie ${cfg.pos} cores. Ex: ${PALETA.slice(0, cfg.pos).join("")}\n• O bot diz só quantas acertou.\n\n` +
        `_Marque pessoas para convidar (1 min)._`,
      mentions: [ctx.autorJid],
    }, { quoted: ctx.msg });
  },
};

const stopCmd = {
  nome: "stopmastermind",
  aliases: ["stopmm"],
  soGrupo: true,
  executar: async (ctx) => {
    const gid = ctx.jid || ctx.from;
    const sess = getSessao(gid, TIPO);
    if (!sess) return ctx.reply("🩷 Não há Mastermind em andamento.");
    if (!ehParticipante(sess, ctx.autorJid)) return ctx.reply("❌ Você não participa desta partida.");
    delSessao(gid, TIPO);
    return ctx.reply(`🛑 *MASTERMIND ENCERRADO*\n\nSequência: ${sess.segredo.join("")}`);
  },
};

export async function jogada(ctx, sess, texto) {
  if (sess.tipo !== TIPO) return false;
  const cores = parseTentativa(texto);
  if (!cores.length) return false;

  const gid = ctx.jid || ctx.from;
  const atual = sess.jogadores[sess.vez % sess.jogadores.length];
  if (sess.jogadores.length > 1 && numero(atual.jid) !== numero(ctx.autorJid)) {
    await ctx.reply(`⚠️ Não é sua vez, @${ctx.autorNumber}.\n\n🎮 Vez de @${atual.num}.`, { mentions: [ctx.autorJid, atual.jid] });
    return true;
  }

  const dispon = PALETA.slice(0, sess.cfg.cores);
  const fora = cores.filter(c => !dispon.includes(c));
  if (cores.length !== sess.cfg.pos) {
    await ctx.reply(`⚠️ Tentativa inválida.\n\nEnvie *${sess.cfg.pos}* cores.`);
    return true;
  }
  if (fora.length) {
    await ctx.reply(`⚠️ Tentativa inválida.\n\nVocê usou cores fora desta rodada: ${[...new Set(fora)].join(" ")}\n\n🎨 Disponíveis:\n${dispon.join(" ")}`);
    return true;
  }
  if (new Set(cores).size !== cores.length) {
    await ctx.reply(`⚠️ Tentativa inválida.\n\nVocê não pode repetir cores.\n\nUse ${sess.cfg.pos} cores diferentes.`);
    return true;
  }

  const acertosPos = cores.filter((c, i) => c === sess.segredo[i]).length;
  // cores certas mas na posição errada (sem duplicatas, então é simples)
  const acertosCor = cores.filter((c, i) => c !== sess.segredo[i] && sess.segredo.includes(c)).length;
  sess.historico.push({ cores, acertos: acertosPos, acertosCor });
  tocar(sess);

  if (acertosPos === sess.cfg.pos) {
    delSessao(gid, TIPO);
    await ctx.conn.sendMessage(gid, {
      text: `🔐 *MASTERMIND*\n\n🎨 Sua tentativa:\n${cores.join("")}\n\n🎯 Acertos: ${acertosPos}/${sess.cfg.pos}\n\n🎉 *PARABÉNS!*\n@${ctx.autorNumber} descobriu a sequência.`,
      mentions: [ctx.autorJid],
    }, { quoted: ctx.msg });
    return true;
  }
  const restantes = sess.cfg.max - sess.historico.length;
  if (restantes <= 0) {
    delSessao(gid, TIPO);
    await ctx.reply(`💀 *FIM DE JOGO*\n\nA sequência era:\n${sess.segredo.join("")}\n\n🔐 Jogo encerrado.`);
    return true;
  }
  sess.vez = (sess.vez + 1) % sess.jogadores.length;
  const prox = sess.jogadores[sess.vez];
  await ctx.conn.sendMessage(gid, {
    text:
      `🔐 *MASTERMIND*\n\n🎨 Sua tentativa:\n${cores.join("")}\n\n🎯 Posição certa: ${acertosPos}/${sess.cfg.pos}\n🔄 Cor certa, posição errada: ${acertosCor}\n❤️ Tentativas restantes: ${restantes}` +
      (sess.jogadores.length > 1 ? `\n\n🎮 Vez de @${prox.num}` : ``),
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
      `🎮 *CONVITE PARA MASTERMIND*\n\n` +
      novos.map(j => `@${j.split("@")[0]}`).join(", ") +
      `, @${ctx.autorNumber} está chamando vocês.\n\n⏳ 1 minuto: *sim* ou *não*`,
    mentions: [ctx.autorJid, ...novos],
  }, { quoted: ctx.msg });
}

export async function aceitarConvite(ctx) {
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
