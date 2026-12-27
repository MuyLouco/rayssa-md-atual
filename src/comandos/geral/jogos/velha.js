/**
 * RAYSSA MD — Jogo da Velha híbrido
 *
 * #velha
 *   -> abre o Rich XO local (contra IA / local).
 *
 * #velha @pessoa
 *   -> cria duelo REAL no grupo, controlado pelo backend da Rayssa.
 *   -> somente os dois JIDs escolhidos podem jogar.
 *   -> jogadas são números 1..9 sem prefixo.
 *
 * Motivo do modo híbrido:
 * o HTML Rich do WhatsApp executa no cliente e não entrega ao bot, de forma
 * autenticada, qual membro tocou em cada célula. Portanto um PvP realmente
 * bloqueado precisa validar as jogadas no backend.
 */
import { ARCADE_BASE_CSS, sendHtmlGame } from "./_htmlGame.js";
import {
  getSessao, setSessao, delSessao, tocar,
  criarConvite, ehParticipante, numero
} from "../../../sistemas/jogos.js";
import { resolverJidParticipante } from "../../../ajudantes/grupo_helpers.js";
import { extractNumber, getParticipantId, toJid } from "../../../ferramentas/utils.js";

const TIPO = "velha";
const NUM_EMOJIS = ["1️⃣","2️⃣","3️⃣","4️⃣","5️⃣","6️⃣","7️⃣","8️⃣","9️⃣"];
const MARCAS = ["❌","⭕"];
const COMB = [
  [0,1,2],[3,4,5],[6,7,8],
  [0,3,6],[1,4,7],[2,5,8],
  [0,4,8],[2,4,6],
];

export const RICH_XO_HTML = `<style>
${ARCADE_BASE_CSS}
.modes{display:flex;gap:7px;margin-bottom:10px}.modes .button{flex:1}.active{background:#00a884;color:#071713;border-color:#00c69b}.xo-grid{display:grid;grid-template-columns:repeat(3,1fr);background:#10191e}.cell{aspect-ratio:1;border:0;background:transparent;color:#edf2f4;font:bold 52px Arial;border-right:1px solid #34434b;border-bottom:1px solid #34434b}.cell:nth-child(3n){border-right:0}.cell:nth-last-child(-n+3){border-bottom:0}.cell.o{color:#00c99a}.cell.win{background:rgba(0,168,132,.18)}
</style><body><div class="wrap"><div class="card"><div class="head"><div><div class="brand">RAYSSA ARCADE</div><div class="title">JOGO DA VELHA</div></div><div class="stats"><div><div class="label">X</div><div class="value" id="sx">0</div></div><div><div class="label">EMPATES</div><div class="value" id="sd">0</div></div><div><div class="label">O</div><div class="value" id="so">0</div></div></div></div>
<div class="main"><div class="modes"><button class="button active" id="ai">CONTRA IA</button><button class="button" id="pvp">2 JOGADORES</button></div><div class="board"><div class="xo-grid" id="grid"></div><div class="overlay hidden" id="overlay"><div class="overlay-title" id="result">VIT&Oacute;RIA</div><div class="overlay-sub">TOQUE EM NOVA RODADA</div></div></div><div class="controls"><button class="button primary" id="reset">NOVA RODADA</button></div><div class="status" id="status">SUA VEZ &bull; JOGUE COM X</div></div></div></div>
<script>
const grid=document.getElementById('grid'),statusEl=document.getElementById('status'),overlay=document.getElementById('overlay'),resultEl=document.getElementById('result');let board=Array(9).fill(''),turn='X',mode='ai',over=false,scores={X:0,O:0,D:0};const wins=[[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
function winner(b){for(const line of wins)if(b[line[0]]&&b[line[0]]===b[line[1]]&&b[line[0]]===b[line[2]])return {who:b[line[0]],line};return b.every(Boolean)?{who:'D',line:[]}:null}
function render(win=[]){grid.innerHTML='';board.forEach((v,i)=>{const b=document.createElement('button');b.className='cell'+(v==='O'?' o':'')+(win.includes(i)?' win':'');b.textContent=v;b.disabled=!!v||over;b.addEventListener('pointerdown',e=>{e.preventDefault();play(i)});grid.appendChild(b)});document.getElementById('sx').textContent=scores.X;document.getElementById('so').textContent=scores.O;document.getElementById('sd').textContent=scores.D}
function finish(r){over=true;scores[r.who]++;render(r.line);resultEl.textContent=r.who==='D'?'EMPATE':r.who+' VENCEU';overlay.classList.remove('hidden');statusEl.textContent=resultEl.textContent}
function play(i){if(over||board[i])return;board[i]=turn;let r=winner(board);if(r)return finish(r);turn=turn==='X'?'O':'X';render();statusEl.textContent='VEZ DE '+turn;if(mode==='ai'&&turn==='O')setTimeout(aiMove,280)}
function aiMove(){if(over)return;let pick=null;for(const who of ['O','X'])for(const line of wins){const vals=line.map(i=>board[i]);if(vals.filter(v=>v===who).length===2&&vals.includes('')){pick=line[vals.indexOf('')];break}if(pick!==null)break}if(pick===null&&board[4]==='')pick=4;if(pick===null){const empty=board.map((v,i)=>v===''?i:-1).filter(i=>i>=0);pick=empty[Math.floor(Math.random()*empty.length)]}play(pick)}
function reset(){board=Array(9).fill('');turn='X';over=false;overlay.classList.add('hidden');statusEl.textContent=mode==='ai'?'SUA VEZ • JOGUE COM X':'VEZ DO JOGADOR X';render()}
function setMode(next){mode=next;document.getElementById('ai').classList.toggle('active',mode==='ai');document.getElementById('pvp').classList.toggle('active',mode==='pvp');reset()}
document.getElementById('ai').addEventListener('pointerdown',()=>setMode('ai'));document.getElementById('pvp').addEventListener('pointerdown',()=>setMode('pvp'));document.getElementById('reset').addEventListener('pointerdown',reset);reset();
</script></body>`;

function tabuleiro(b) {
  const cel = (i) => b[i] === null ? NUM_EMOJIS[i] : MARCAS[b[i]];
  return [
    `${cel(0)}${cel(1)}${cel(2)}`,
    `${cel(3)}${cel(4)}${cel(5)}`,
    `${cel(6)}${cel(7)}${cel(8)}`,
  ].join("\n");
}

function venceu(b, p) {
  return COMB.some(c => c.every(i => b[i] === p));
}

function parseMention(ctx) {
  return ctx.mentionedJids?.[0]
    || ctx.msg?.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]
    || null;
}

function numerosParticipante(p) {
  const vals = [
    p?.phoneNumber,
    p?.id,
    p?.lid,
    getParticipantId(p),
    resolverJidParticipante(p),
  ];
  return vals
    .map(v => extractNumber(String(v || "")))
    .filter(Boolean);
}

function resolverJogador(ctx, jidOuNumero) {
  const n = numero(jidOuNumero);
  if (!n) return null;

  const meta = ctx.groupMeta;
  const p = (meta?.participants || []).find(
    item => numerosParticipante(item).includes(n)
  ) || null;

  // ID de identidade: telefone real sempre que disponível.
  const jidIdentidade = toJid(n);

  // ID de menção: em grupos LID, usar o mesmo formato do participant faz
  // o WhatsApp renderizar @ corretamente.
  let mentionJid = null;
  if (p) {
    if (typeof p === "string") mentionJid = p;
    else mentionJid = p.id || resolverJidParticipante(p) || p.phoneNumber || null;
  }
  if (!mentionJid) mentionJid = jidOuNumero?.includes?.("@") ? jidOuNumero : jidIdentidade;

  return {
    jid: jidIdentidade,
    mentionJid,
    num: n,
  };
}

function mentionsDaSessao(sess) {
  return Array.from(new Set(
    (sess?.jogadores || [])
      .map(j => j.mentionJid || j.jid)
      .filter(Boolean)
  ));
}

function textoJogadores(sess) {
  return `❌ @${sess.jogadores[0].num}\n⭕ @${sess.jogadores[1].num}`;
}

async function enviarEstado(ctx, sess, {
  titulo = "⭕❌ JOGO DA VELHA",
  extra = "",
  quoted = true,
} = {}) {
  const atual = sess.jogadores[sess.vez];
  const text = [
    `*${titulo}*`,
    ``,
    tabuleiro(sess.b),
    ``,
    textoJogadores(sess),
    ``,
    `🎮 Vez de @${atual.num} • ${MARCAS[sess.vez]}`,
    extra ? `` : null,
    extra || null,
    ``,
    `_Envie apenas o número da casa (1-9)._`,
  ].filter(v => v !== null).join("\n");

  return ctx.conn.sendMessage(
    ctx.jid || ctx.from,
    {
      text,
      mentions: mentionsDaSessao(sess),
    },
    quoted ? { quoted: ctx.msg } : undefined,
  );
}

function ajuda(prefixo) {
  return [
    `⭕❌ *JOGO DA VELHA*`,
    ``,
    `🎮 Solo/IA:`,
    `${prefixo}velha`,
    ``,
    `⚔️ Duelo entre membros:`,
    `${prefixo}velha @usuario`,
    ``,
    `No duelo, apenas os dois jogadores escolhidos conseguem jogar.`,
    `Jogadas: envie só o número da casa (1-9), sem prefixo.`,
    `Encerrar: ${prefixo}stopvelha`,
  ].join("\n");
}

const startCmd = {
  nome: "velha",
  aliases: ["jogodavelha", "jdv", "richxo", "velharich"],
  soGrupo: true,

  executar: async (ctx) => {
    const gid = ctx.jid || ctx.from;
    const existente = getSessao(gid, TIPO);
    const alvoRaw = parseMention(ctx);

    // Sem @: mantém exatamente o Rich XO local.
    if (!alvoRaw) {
      if (existente) {
        const j0 = existente.jogadores?.[0];
        const j1 = existente.jogadores?.[1];
        return ctx.conn.sendMessage(gid, {
          text:
            `🔒 Já existe um duelo de jogo da velha neste grupo.\n\n` +
            (j0 && j1 ? `❌ @${j0.num} × ⭕ @${j1.num}\n\n` : ``) +
            `Use *${ctx.prefixo}stopvelha* para encerrar.`,
          mentions: mentionsDaSessao(existente),
        }, { quoted: ctx.msg });
      }

      try {
        await sendHtmlGame(ctx.conn, gid, RICH_XO_HTML, {
          quoted: ctx.msg,
          submessageText: "RAYSSA • JOGO DA VELHA",
        });
        try { await ctx.react?.("🎮"); } catch {}
        return;
      } catch (e) {
        console.error("[VELHA:RICH]", e);
        return ctx.reply(
          `❌ Não consegui abrir *Jogo da Velha* neste WhatsApp.\n` +
          `Atualize o aplicativo e tente novamente.`
        );
      }
    }

    // Com @: duelo REAL e bloqueado pelo backend.
    if (existente) {
      const j0 = existente.jogadores?.[0];
      const j1 = existente.jogadores?.[1];
      return ctx.conn.sendMessage(gid, {
        text:
          `🔒 Já existe um duelo de jogo da velha neste grupo.\n\n` +
          (j0 && j1 ? `❌ @${j0.num} × ⭕ @${j1.num}` : ``),
        mentions: mentionsDaSessao(existente),
      }, { quoted: ctx.msg });
    }

    const host = resolverJogador(ctx, ctx.autorJid || ctx.autorNumber);
    const alvo = resolverJogador(ctx, alvoRaw);

    if (!host || !alvo) return ctx.reply("🩷 Não consegui identificar os jogadores.");
    if (host.num === alvo.num) return ctx.reply("🩷 Marque outra pessoa.");
    if (String(ctx.botNumber || "") && alvo.num === String(ctx.botNumber)) {
      return ctx.reply("🩷 Escolha uma pessoa do grupo, não a Rayssa.");
    }

    // Garante que o alvo realmente pertence ao grupo atual.
    const alvoNoGrupo = (ctx.groupMeta?.participants || []).some(
      p => numerosParticipante(p).includes(alvo.num)
    );
    if (!alvoNoGrupo) return ctx.reply("🩷 Essa pessoa não está no grupo.");

    const sess = {
      tipo: TIPO,
      modo: "duelo",
      pendente: true,
      jogadores: [
        { ...host, marca: "❌" },
        { ...alvo, marca: "⭕" },
      ],
      vez: 0,
      b: Array(9).fill(null),
      criadoEm: Date.now(),
    };

    setSessao(gid, TIPO, sess);
    criarConvite(gid, TIPO, host.jid, [alvo.jid], 5 * 60_000);

    return ctx.conn.sendMessage(gid, {
      text:
        `🎮 *CONVITE • JOGO DA VELHA*\n\n` +
        `@${alvo.num}, @${host.num} te desafiou.\n\n` +
        `❌ @${host.num}\n` +
        `⭕ @${alvo.num}\n\n` +
        `Responda *sim* para aceitar ou *não* para recusar.\n\n` +
        `🔒 A partida ficará bloqueada somente para vocês dois.`,
      mentions: mentionsDaSessao(sess),
    }, { quoted: ctx.msg });
  },
};

async function iniciar(ctx, sess) {
  if (!sess || sess.tipo !== TIPO) return false;

  sess.pendente = false;
  sess.vez = 0;
  tocar(sess);

  await enviarEstado(ctx, sess, {
    titulo: "⭕❌ PARTIDA INICIADA",
    extra: "🔒 Apenas os dois jogadores acima podem realizar jogadas.",
  });
  return true;
}

const stopCmd = {
  nome: "stopvelha",
  aliases: ["stopjdv", "cancelarvelha"],
  soGrupo: true,

  executar: async (ctx) => {
    const gid = ctx.jid || ctx.from;
    const sess = getSessao(gid, TIPO);

    if (!sess) return ctx.reply("🩷 Não há jogo da velha em andamento.");

    // Participantes podem encerrar. Admin/dono também pode destravar o grupo
    // caso algum jogador suma.
    const pode =
      ehParticipante(sess, ctx.autorJid) ||
      ctx.eAdminGrupo ||
      ctx.eDono;

    if (!pode) {
      return ctx.reply("❌ Você não participa desta partida.");
    }

    const mentions = mentionsDaSessao(sess);
    delSessao(gid, TIPO);

    return ctx.conn.sendMessage(gid, {
      text: "🛑 Jogo da velha encerrado.",
      mentions,
    }, { quoted: ctx.msg });
  },
};

export async function jogada(ctx, sess, texto) {
  if (!sess || sess.tipo !== TIPO || sess.modo !== "duelo" || sess.pendente) return false;

  const raw = String(texto || "").trim();
  if (!/^[1-9]$/.test(raw)) return false;

  // BLOQUEIO PRINCIPAL: valida backend, não HTML/cliente.
  if (!ehParticipante(sess, ctx.autorJid)) {
    return false;
  }

  const atual = sess.jogadores[sess.vez];

  if (numero(atual.jid) !== numero(ctx.autorJid)) {
    await ctx.conn.sendMessage(ctx.jid || ctx.from, {
      text:
        `⚠️ Não é sua vez.\n\n` +
        `🎮 Agora joga @${atual.num} • ${MARCAS[sess.vez]}`,
      mentions: [atual.mentionJid || atual.jid],
    }, { quoted: ctx.msg });
    return true;
  }

  const idx = Number(raw) - 1;
  if (sess.b[idx] !== null) {
    await ctx.reply("⚠️ Essa posição já está ocupada.\n\nEscolha outra casa.");
    return true;
  }

  sess.b[idx] = sess.vez;
  tocar(sess);

  const gid = ctx.jid || ctx.from;

  if (venceu(sess.b, sess.vez)) {
    const vencedor = atual;
    const finalBoard = tabuleiro(sess.b);
    const jogadores = textoJogadores(sess);
    const mentions = mentionsDaSessao(sess);
    delSessao(gid, TIPO);

    await ctx.conn.sendMessage(gid, {
      text:
        `⭕❌ *JOGO DA VELHA*\n\n` +
        `${finalBoard}\n\n` +
        `${jogadores}\n\n` +
        `🏆 *VENCEDOR*\n` +
        `@${vencedor.num} venceu a partida!`,
      mentions,
    }, { quoted: ctx.msg });
    return true;
  }

  if (sess.b.every(x => x !== null)) {
    const finalBoard = tabuleiro(sess.b);
    const mentions = mentionsDaSessao(sess);
    delSessao(gid, TIPO);

    await ctx.conn.sendMessage(gid, {
      text:
        `⭕❌ *JOGO DA VELHA*\n\n` +
        `${finalBoard}\n\n` +
        `🤝 *EMPATE*\nNinguém venceu.`,
      mentions,
    }, { quoted: ctx.msg });
    return true;
  }

  sess.vez = 1 - sess.vez;
  await enviarEstado(ctx, sess, { titulo: "⭕❌ JOGO DA VELHA" });
  return true;
}

export async function aceitarConvite(ctx) {
  const gid = ctx.jid || ctx.from;
  const sess = getSessao(gid, TIPO);

  if (!sess || sess.modo !== "duelo" || !sess.pendente) return false;

  // Só o alvo escolhido pode aceitar.
  const alvo = sess.jogadores[1];
  if (numero(alvo.jid) !== numero(ctx.autorJid)) return false;

  await iniciar(ctx, sess);
  return true;
}

export async function recusarConvite(ctx) {
  const gid = ctx.jid || ctx.from;
  const sess = getSessao(gid, TIPO);

  if (!sess || sess.modo !== "duelo" || !sess.pendente) return false;

  // Só o alvo escolhido pode recusar.
  const alvo = sess.jogadores[1];
  if (numero(alvo.jid) !== numero(ctx.autorJid)) return false;

  const mentions = mentionsDaSessao(sess);
  delSessao(gid, TIPO);

  await ctx.conn.sendMessage(gid, {
    text: `❌ @${alvo.num} recusou o convite para o jogo da velha.`,
    mentions,
  }, { quoted: ctx.msg });

  return true;
}

// Usado pelo filtro para informar terceiros sem permitir que a jogada entre.
export function partidaBloqueadaPara(ctx, sess, texto) {
  if (!sess || sess.tipo !== TIPO || sess.modo !== "duelo" || sess.pendente) return false;
  if (!/^[1-9]$/.test(String(texto || "").trim())) return false;
  return !ehParticipante(sess, ctx.autorJid);
}

export function textoBloqueio(sess) {
  if (!sess?.jogadores?.length) return "🔒 Essa partida está bloqueada para os jogadores escolhidos.";
  return (
    `🔒 Essa partida está bloqueada.\n\n` +
    `Só podem jogar:\n` +
    `❌ @${sess.jogadores[0].num}\n` +
    `⭕ @${sess.jogadores[1].num}`
  );
}

export function mencoesBloqueio(sess) {
  return mentionsDaSessao(sess);
}

export default [startCmd, stopCmd];
