// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/jogos/campominado.js
//   Versão PvP. 9x9. 3 vidas cada. Coordenadas A1..I9.
// ════════════════════════════════════════════════════════
import { getSessao, setSessao, delSessao, tocar, criarConvite, ehParticipante, numero } from "../../../sistemas/jogos.js";

const TIPO = "campominado";
const ROWS = 9, COLS = 9, MINAS = 12;
const LETRAS = ["🇦","🇧","🇨","🇩","🇪","🇫","🇬","🇭","🇮"];
const NUMS = ["1️⃣","2️⃣","3️⃣","4️⃣","5️⃣","6️⃣","7️⃣","8️⃣","9️⃣"];

function novaPart(jogadores){
  const minas = new Set();
  while (minas.size < MINAS) minas.add(Math.floor(Math.random()*ROWS*COLS));
  return {
    tipo: TIPO,
    jogadores: jogadores.map(j => ({ ...j, vidas: 3 })),
    vez: 0,
    minas,
    aberto: new Set(),
  };
}
function render(sess){
  let s = "⬛" + NUMS.join("") + "\n";
  for (let r=0;r<ROWS;r++){
    s += LETRAS[r];
    for (let c=0;c<COLS;c++){
      const idx = r*COLS+c;
      if (sess.aberto.has(idx)) s += sess.minas.has(idx) ? "💣" : "🟩";
      else s += "⬜";
    }
    s += "\n";
  }
  return s;
}
function parseCoord(t){
  const m = String(t||"").trim().toUpperCase().match(/^([A-I])\s*([1-9])$/);
  if (!m) return null;
  return (m[1].charCodeAt(0)-65)*COLS + (parseInt(m[2],10)-1);
}
function parseMention(ctx){
  return ctx.mentionedJids?.[0]
      || ctx.msg?.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]
      || null;
}

function ajuda(prefixo){
  return [
    `💣 *CAMPO MINADO PvP*`,
    ``,
    `Cada jogador escolhe uma casa por turno.`,
    `🟩 segura · 💣 mina (perde 1 vida).`,
    `Cada jogador tem 3 vidas. Quem zerar, perde.`,
    ``,
    `*Como usar:*`,
    `${prefixo}campominado @usuario`,
    ``,
    `Alias: ${prefixo}cm`,
    `Jogadas: envie coordenada (ex: C5), sem prefixo.`,
    `Encerrar: ${prefixo}stopcm (só participantes).`,
  ].join("\n");
}

const startCmd = {
  nome: "campominado",
  aliases: ["cm"],
  soGrupo: true,
  executar: async (ctx) => {
    const gid = ctx.jid || ctx.from;
    if (getSessao(gid, TIPO)) return ctx.reply(`🩷 Já há Campo Minado em andamento. Use *${ctx.prefixo}stopcm*.`);
    const alvo = parseMention(ctx);
    if (!alvo) return ctx.reply(`⚠️ Marque o membro que deseja desafiar.\n\nExemplo: ${ctx.prefixo}campominado @usuario`);
    if (numero(alvo) === numero(ctx.autorJid)) return ctx.reply("😂 Aí não, né? Desafie outra pessoa.");
    const sess = novaPart([
      { jid: ctx.autorJid, num: ctx.autorNumber },
      { jid: alvo,         num: alvo.split("@")[0] },
    ]);
    sess.pendente = true;
    setSessao(gid, TIPO, sess);
    criarConvite(gid, TIPO, ctx.autorJid, [alvo], 5*60_000);
    await ctx.conn.sendMessage(gid, {
      text: `💣 Olá, @${alvo.split("@")[0]}!\n\n@${ctx.autorNumber} te desafiou para uma partida de Campo Minado.\n\nDigite *sim* para aceitar ou *não* para recusar.`,
      mentions: [ctx.autorJid, alvo],
    }, { quoted: ctx.msg });
  },
};

const stopCmd = {
  nome: "stopcampominado",
  aliases: ["stopcm"],
  soGrupo: true,
  executar: async (ctx) => {
    const gid = ctx.jid || ctx.from;
    const sess = getSessao(gid, TIPO);
    if (!sess) return ctx.reply("🩷 Não há Campo Minado em andamento.");
    if (!ehParticipante(sess, ctx.autorJid)) return ctx.reply("❌ Você não participa desta partida.");
    delSessao(gid, TIPO);
    return ctx.reply("🛑 Campo Minado encerrado.");
  },
};

export async function jogada(ctx, sess, texto){
  if (sess.tipo !== TIPO || sess.pendente) return false;
  const idx = parseCoord(texto);
  if (idx === null) return false;
  const atual = sess.jogadores[sess.vez];
  if (numero(atual.jid) !== numero(ctx.autorJid)){
    await ctx.reply(`⚠️ Não é sua vez, @${ctx.autorNumber}.\n\n🎮 Vez de @${atual.num}.`, { mentions: [ctx.autorJid, atual.jid] });
    return true;
  }
  if (sess.aberto.has(idx)){ await ctx.reply("⚠️ Essa casa já foi aberta.\n\nEscolha outra posição."); return true; }
  sess.aberto.add(idx);
  tocar(sess);
  const gid = ctx.jid || ctx.from;
  const explodiu = sess.minas.has(idx);
  if (explodiu) atual.vidas -= 1;
  const status = sess.jogadores.map(j => `❤️ @${j.num}: ${j.vidas}/3`).join("\n");
  if (atual.vidas <= 0){
    const venc = sess.jogadores.find(j => j.jid !== atual.jid);
    delSessao(gid, TIPO);
    await ctx.conn.sendMessage(gid, {
      text: `💥💣 *BOOOOOOM!* 💣💥\n\n*@${atual.num} EXPLODIU PELA TERCEIRA VEZ!*\n\n✨🏆 *@${venc.num} VENCEU A PARTIDA!* 🏆✨\n\n${render(sess)}`,
      mentions: sess.jogadores.map(j=>j.jid),
    }, { quoted: ctx.msg });
    return true;
  }
  sess.vez = 1 - sess.vez;
  const prox = sess.jogadores[sess.vez];
  await ctx.conn.sendMessage(gid, {
    text:
      (explodiu ? `💥💣 *BOOOM!*\n@${atual.num} encontrou uma mina!` : `✅ Casa segura!`) +
      `\n\n${status}\n\n🎮 Vez de @${prox.num}\n\n${render(sess)}`,
    mentions: [...sess.jogadores.map(j=>j.jid), prox.jid],
  }, { quoted: ctx.msg });
  return true;
}

export async function aceitarConvite(ctx){
  const gid = ctx.jid || ctx.from;
  const sess = getSessao(gid, TIPO);
  if (!sess || !sess.pendente) return;
  if (numero(sess.jogadores[1].jid) !== numero(ctx.autorJid)) return;
  sess.pendente = false; tocar(sess);
  const status = sess.jogadores.map(j => `❤️ @${j.num}: 3 vidas`).join("\n");
  await ctx.conn.sendMessage(gid, {
    text: `💣 *CAMPO MINADO INICIADO*\n\n${status}\n\n🎮 Vez de @${sess.jogadores[0].num}\n\n${render(sess)}`,
    mentions: sess.jogadores.map(j=>j.jid),
  }, { quoted: ctx.msg });
}
export async function recusarConvite(ctx){
  const gid = ctx.jid || ctx.from;
  const sess = getSessao(gid, TIPO);
  if (sess?.pendente) delSessao(gid, TIPO);
  await ctx.reply(`❌ @${ctx.autorNumber} recusou o convite.`, { mentions: [ctx.autorJid] });
}

export default [startCmd, stopCmd];
