// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/jogos/ligue4.js
// ════════════════════════════════════════════════════════
import { getSessao, setSessao, delSessao, tocar, criarConvite, ehParticipante, numero } from "../../../sistemas/jogos.js";

const TIPO = "ligue4";
const COLS = 7, ROWS = 6;
const PEDRAS = ["🔴","🟡"];
const HEAD = "1️⃣2️⃣3️⃣4️⃣5️⃣6️⃣7️⃣";

function novaBoard(){ return Array.from({length:ROWS},()=>Array(COLS).fill(null)); }
function render(b){ return [HEAD, ...b.map(r => r.map(c => c===null ? "⚪" : PEDRAS[c]).join(""))].join("\n"); }
function dropar(b, col, p){ for (let r=ROWS-1;r>=0;r--) if (b[r][col]===null){ b[r][col]=p; return r; } return -1; }
function venceu(b, p){
  const dirs = [[0,1],[1,0],[1,1],[1,-1]];
  for (let r=0;r<ROWS;r++) for (let c=0;c<COLS;c++){
    if (b[r][c]!==p) continue;
    for (const [dr,dc] of dirs){
      let ok=true;
      for (let k=1;k<4;k++){ const nr=r+dr*k, nc=c+dc*k; if(nr<0||nr>=ROWS||nc<0||nc>=COLS||b[nr][nc]!==p){ok=false;break;} }
      if (ok) return true;
    }
  }
  return false;
}
function parseMention(ctx){
  return ctx.mentionedJids?.[0]
      || ctx.msg?.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]
      || null;
}

function ajuda(prefixo){
  return [
    `🔴🟡 *LIGUE 4*`,
    ``,
    `Conecte 4 peças na horizontal, vertical ou diagonal.`,
    ``,
    `*Como usar:*`,
    `${prefixo}ligue4 @usuario`,
    ``,
    `Alias: ${prefixo}l4`,
    `Jogadas: envie só a coluna (1-7), sem prefixo.`,
    `Encerrar: ${prefixo}stopligue4 (só participantes).`,
  ].join("\n");
}

const startCmd = {
  nome: "ligue4",
  aliases: ["l4"],
  soGrupo: true,
  executar: async (ctx) => {
    const gid = ctx.jid || ctx.from;
    if (getSessao(gid, TIPO)) return ctx.reply(`🩷 Já há Ligue 4 em andamento. Use *${ctx.prefixo}stopl4*.`);
    const alvo = parseMention(ctx);
    if (!alvo) return ctx.reply(ajuda(ctx.prefixo));
    if (numero(alvo) === numero(ctx.autorJid)) return ctx.reply("🩷 Marque outra pessoa.");

    const sess = {
      tipo: TIPO, pendente: true,
      jogadores: [
        { jid: ctx.autorJid, num: ctx.autorNumber },
        { jid: alvo,         num: alvo.split("@")[0] },
      ],
      vez: 0, b: novaBoard(),
    };
    setSessao(gid, TIPO, sess);
    criarConvite(gid, TIPO, ctx.autorJid, [alvo], 5*60_000);
    await ctx.conn.sendMessage(gid, {
      text: `🎮 *CONVITE PARA LIGUE 4*\n\n@${alvo.split("@")[0]}, @${ctx.autorNumber} está chamando você.\n\nResponda: *sim* ou *não*`,
      mentions: [ctx.autorJid, alvo],
    }, { quoted: ctx.msg });
  },
};

const stopCmd = {
  nome: "stopligue4",
  aliases: ["stopl4"],
  soGrupo: true,
  executar: async (ctx) => {
    const gid = ctx.jid || ctx.from;
    const sess = getSessao(gid, TIPO);
    if (!sess) return ctx.reply("🩷 Não há Ligue 4 em andamento.");
    if (!ehParticipante(sess, ctx.autorJid)) return ctx.reply("❌ Você não participa desta partida.");
    delSessao(gid, TIPO);
    return ctx.reply("🛑 Ligue 4 encerrado.");
  },
};

export async function jogada(ctx, sess, texto){
  if (sess.tipo !== TIPO || sess.pendente) return false;
  const n = parseInt(String(texto).trim(),10);
  if (!(n>=1 && n<=7)) return false;
  const atual = sess.jogadores[sess.vez];
  if (numero(atual.jid) !== numero(ctx.autorJid)){
    await ctx.reply(`⚠️ Não é sua vez, @${ctx.autorNumber}.\n\n🎮 Vez de @${atual.num}.`, { mentions: [ctx.autorJid, atual.jid] });
    return true;
  }
  const col = n-1;
  const r = dropar(sess.b, col, sess.vez);
  if (r<0){ await ctx.reply("⚠️ Essa coluna está cheia.\n\nEscolha outra coluna."); return true; }
  tocar(sess);
  const gid = ctx.jid || ctx.from;
  if (venceu(sess.b, sess.vez)){
    delSessao(gid, TIPO);
    await ctx.conn.sendMessage(gid, { text: `🏆 *VENCEDOR*\n\n${PEDRAS[sess.vez]} @${atual.num} conectou 4 peças!\n\n${render(sess.b)}`, mentions: [atual.jid] }, { quoted: ctx.msg });
    return true;
  }
  if (sess.b.every(row => row.every(c => c!==null))){
    delSessao(gid, TIPO);
    await ctx.reply(`🤝 *EMPATE*\n\n${render(sess.b)}`);
    return true;
  }
  sess.vez = 1 - sess.vez;
  const prox = sess.jogadores[sess.vez];
  await ctx.conn.sendMessage(gid, {
    text: `🔴🟡 *LIGUE 4*\n\n🔴 @${sess.jogadores[0].num}\n🟡 @${sess.jogadores[1].num}\n\n🎮 Vez de @${prox.num}\n\n${render(sess.b)}`,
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
  await ctx.conn.sendMessage(gid, {
    text: `🔴🟡 *LIGUE 4 INICIADO*\n\n🔴 @${sess.jogadores[0].num}\n🟡 @${sess.jogadores[1].num}\n\n🎮 Vez de @${sess.jogadores[0].num}\n\n${render(sess.b)}`,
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
