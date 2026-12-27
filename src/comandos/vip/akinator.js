import { TOKEN_CP } from "../../config/tokens.js";
import { akinatorSalvar, akinatorHistorico } from "../../banco/db.js";
import { modoTexto } from "../../ajudantes/sessao_escolha.js";

// ══════════════════════════════════════════════════════════
//  RAYSSA MD — comandos/vip/akinator.js
//  Gênio Akinator — exclusivo 💎 VIP.
//  • Barra de progresso a cada pergunta
//  • Confirmação de acerto no final
//  • Histórico de partidas com % de acertos
// ══════════════════════════════════════════════════════════

const TOKEN = TOKEN_CP;
const BASE  = "https://api.cloudpaniel.com.br/api/fun/akinator";

const sessions = (globalThis.akinatorSessions ||= new Map());

// pending = aguardando confirmação de acerto { guess, step }
const pending = (globalThis.akinatorPending ||= new Map());

async function jget(url) {
  const res = await fetch(url);
  return res.json();
}

// ── Barra de progresso ─────────────────────────────────────
function normPct(raw) {
  const n = Number(raw ?? 0);
  return Math.round(n > 0 && n < 1 ? n * 100 : n);
}

function barra(pct) {
  const total = 10;
  const cheio = Math.round((pct / 100) * total);
  return "▰".repeat(cheio) + "▱".repeat(total - cheio);
}

function labelProgresso(pct) {
  if (pct >= 90) return "🔥 Quase lá! O Gênio está confiante...";
  if (pct >= 70) return "🎯 Chegando perto...";
  if (pct >= 50) return "🤔 Já tenho algumas ideias...";
  if (pct >= 30) return "🌫️ Ainda bem longe...";
  return "❓ Só começando a raciocinar...";
}

// ── Helpers de lista ───────────────────────────────────────
function listaParaNative(lista) {
  return {
    name: "single_select",
    buttonParamsJson: JSON.stringify({
      title: lista.text || "Selecionar",
      sections: lista.sections || [],
    }),
  };
}

function textoFallback(body, listas) {
  const linhas = [String(body || "").trim(), "", "🩷 *Opções:*"];
  for (const lista of listas || []) {
    linhas.push(`• 〘 ${lista.text || "Selecionar"} 〙`);
    for (const sec of lista.sections || []) {
      if (sec.title) linhas.push(`  *${sec.title}*`);
      for (const row of sec.rows || []) linhas.push(`  – ${row.title} → \`${row.id}\``);
    }
  }
  return linhas.join("\n");
}

async function enviarListasAkinator(ctx, { body, footer, botoes }) {
  const listas = (botoes || []).filter((b) => b?.sections?.length);
  const from = ctx.jid || ctx.from;

  // iOS / sem botões → vai direto pro texto sem tentar interactiveMessage
  if (modoTexto(ctx)) {
    await ctx.conn.sendMessage(from, { text: textoFallback(body, listas) }, { quoted: ctx.msg });
    return;
  }

  try {
    await ctx.conn.sendMessage(from, {
      interactiveMessage: {
        title: body,
        footer,
        nativeFlowMessage: {
          messageParamsJson: JSON.stringify({
            bottom_sheet: {
              in_thread_buttons_limit: Math.max(1, listas.length),
              list_title: "Opções",
              button_title: "Selecionar",
            },
          }),
          buttons: listas.map(listaParaNative),
        },
      },
    }, { quoted: ctx.msg });
  } catch {
    await ctx.conn.sendMessage(from, { text: textoFallback(body, listas) }, { quoted: ctx.msg });
  }
}

// ── Listas de botões ───────────────────────────────────────
function listaControles(prefixo, { incluirVoltar = true } = {}) {
  const p = prefixo;
  const rows = [];
  if (incluirVoltar)
    rows.push({ title: "🔙 Voltar",    description: "Volta à pergunta anterior", id: `${p}akinator back` });
  rows.push({ title: "📊 Status",    description: "Ver progresso do jogo",     id: `${p}akinator status` });
  rows.push({ title: "🔄 Reiniciar", description: "Começar nova partida",      id: `${p}akinator restart` });
  rows.push({ title: "⏹️ Encerrar",  description: "Encerrar jogo atual",       id: `${p}akinator end` });
  return { text: "⚙️ Opções", sections: [{ title: "Controles", rows }] };
}

function listaRespostas(prefixo, answers) {
  if (!answers?.length) return null;
  return {
    text: "📋 Escolher resposta",
    sections: [{
      title: "Sua resposta",
      rows: answers.map((a) => ({
        title: a.text,
        description: "Toque para responder",
        id: `${prefixo}aki ${a.id}`,
      })),
    }],
  };
}

function listaInicio(prefixo) {
  const p = prefixo;
  return {
    text: "🎮 Menu Akinator",
    sections: [{
      title: "O que deseja fazer?",
      rows: [
        { title: "▶️ Começar",     description: "Inicia uma nova partida",      id: `${p}akinator start` },
        { title: "📊 Status",      description: "Ver progresso do jogo atual",  id: `${p}akinator status` },
        { title: "🏆 Histórico",   description: "Ver seus acertos e partidas",  id: `${p}akinator historico` },
        { title: "⏹️ Encerrar",    description: "Encerrar partida ativa",       id: `${p}akinator end` },
      ],
    }],
  };
}

function listaPosJogo(prefixo) {
  const p = prefixo;
  return {
    text: "🎲 Próximo passo",
    sections: [{
      title: "Quer continuar?",
      rows: [
        { title: "🔄 Nova partida", description: "Joga outra rodada",        id: `${p}akinator start` },
        { title: "🏆 Histórico",    description: "Ver seus acertos",         id: `${p}akinator historico` },
        { title: "⏹️ Encerrar",     description: "Encerrar e voltar depois", id: `${p}akinator end` },
      ],
    }],
  };
}

function listaConfirmacao(prefixo) {
  const p = prefixo;
  return {
    text: "✅ Acertei?",
    sections: [{
      title: "O Gênio acertou?",
      rows: [
        { title: "✅ Sim, acertou!",  description: "O Gênio adivinhou certo", id: `${p}akinator confirmar sim` },
        { title: "❌ Não, errou!",    description: "O Gênio não acertou",     id: `${p}akinator confirmar nao` },
      ],
    }],
  };
}

// ── Envio de pergunta ──────────────────────────────────────
async function enviarPergunta(ctx, data) {
  const p = ctx.prefixo || "!";
  const answers  = data.answers || [];
  const pct      = normPct(data.progress);
  const step     = Number(data.step ?? 0) + 1;

  const barraLinha = `${barra(pct)} ${pct}%`;
  const label      = labelProgresso(pct);

  const listaRespostasTxt = answers.map((a, i) => `${i} — ${a.text}`).join("\n");
  const body =
    `🧞‍♂️ *Akinator* — Pergunta ${step}\n\n` +
    `${data.question || "..."}\n\n` +
    `${listaRespostasTxt}\n\n` +
    `_Responda com ${p}aki <número> · ex: ${p}aki 0_\n\n` +
    `${barraLinha}\n` +
    `_${label}_`;

  const botoes = [];
  const respostas = listaRespostas(p, answers);
  if (respostas) botoes.push(respostas);
  botoes.push(listaControles(p));

  await enviarListasAkinator(ctx, {
    body,
    footer: "🩷 Rayssa MD — Akinator 💎 VIP",
    botoes,
  });
}

// ── Envio de confirmação de acerto ────────────────────────
async function enviarConfirmacao(ctx, data, userKey) {
  const { conn, jid, msg } = ctx;
  const p = ctx.prefixo || "!";

  pending.set(userKey, {
    guess:    data.guess,
    step:     Number(data.step ?? 0),
  });

  const cap =
    `🧞‍♂️ *Eu acho que é...*\n\n` +
    `*${data.guess?.name || "?"}*\n` +
    `_${data.guess?.description || "-"}_\n\n` +
    `Acertei? 👇`;

  if (data.guess?.photo) {
    await conn.sendMessage(jid, { image: { url: data.guess.photo }, caption: cap }, { quoted: msg });
  } else {
    await conn.sendMessage(jid, { text: cap }, { quoted: msg });
  }

  await enviarListasAkinator(ctx, {
    body: "O Gênio acertou o personagem que você pensou?",
    footer: "🩷 Rayssa MD — Akinator 💎 VIP",
    botoes: [listaConfirmacao(p)],
  });
}

// ── Menu inicial ───────────────────────────────────────────
async function enviarMenu(ctx, extra = "") {
  const p = ctx.prefixo || "!";
  const body =
    `🧞‍♂️ *Akinator* — 💎 VIP\n\n` +
    (extra ? `${extra}\n\n` : "") +
    `Eu sou o Gênio. Pense em qualquer personagem (real ou fictício) e eu vou tentar adivinhar!\n\n` +
    `_Toque em *Começar* para iniciar uma nova partida._`;

  await enviarListasAkinator(ctx, {
    body,
    footer: "🩷 Rayssa MD — Akinator 💎 VIP",
    botoes: [listaInicio(p)],
  });
}

async function enviarPosVitoria(ctx) {
  const p = ctx.prefixo || "!";
  await enviarListasAkinator(ctx, {
    body: "🎉 Quer jogar de novo?",
    footer: "🩷 Rayssa MD — Akinator 💎 VIP",
    botoes: [listaPosJogo(p)],
  });
}

// ── Histórico ──────────────────────────────────────────────
async function enviarHistorico(ctx) {
  const p      = ctx.prefixo || "!";
  const global = akinatorHistorico();

  const pctGlobal = global.total > 0
    ? Math.round((global.acertos / global.total) * 100)
    : 0;

  const body =
    `🏆 *Histórico Global — Akinator*\n\n` +
    `📊 *Taxa de acertos geral:*\n${barra(pctGlobal)} ${pctGlobal}%\n\n` +
    `✅ Acertos: *${global.acertos}*\n` +
    `❌ Erros: *${global.erros}*\n` +
    `🎮 Partidas totais: *${global.total}*`;

  await enviarListasAkinator(ctx, {
    body,
    footer: "🩷 Rayssa MD — Akinator 💎 VIP",
    botoes: [listaInicio(p)],
  });
}

// ══════════════════════════════════════════════════════════
export default {
  nome: "akinator",
  aliases: ["aki", "genio"],
  desc: "🧞‍♂️ Jogue Akinator (💎 VIP) — o gênio adivinha o personagem que você pensou.",
  categoria: "vip",

  async executar(ctx) {
    const { args, reply, conn, jid, msg, autorJid } = ctx;
    const userKey   = autorJid || jid;
    const command   = (args[0] || "").toLowerCase();
    const sessionId = sessions.get(userKey);

    try {
      if (!command) return enviarMenu(ctx);

      // !aki 0 / !aki 1 → resposta direta por número
      if (/^\d+$/.test(command)) {
        if (!sessionId) return enviarMenu(ctx, "⚠️ Você não tem um jogo ativo.");
        const data = await jget(`${BASE}/answer?id=${encodeURIComponent(sessionId)}&answer=${encodeURIComponent(command)}&Token=${TOKEN}`);
        if (!data?.ok) return reply(`❌ Erro: ${data?.error?.message || "Falha desconhecida."}`);
        if (data.win) {
          sessions.delete(userKey);
          await enviarConfirmacao(ctx, data, userKey);
        } else {
          await enviarPergunta(ctx, data);
        }
        return;
      }

      switch (command) {

        case "start": {
          await reply("⏳ Invocando o Gênio...");
          const region = args[1] || "pt";
          const data = await jget(`${BASE}/start?region=${encodeURIComponent(region)}&Token=${TOKEN}`);
          if (!data?.ok) return reply(`❌ Erro ao iniciar: ${data?.error?.message || "Falha desconhecida."}`);
          sessions.set(userKey, data.id);
          await enviarPergunta(ctx, data);
          break;
        }

        case "a":
        case "answer": {
          if (!sessionId) return enviarMenu(ctx, "⚠️ Você não tem um jogo ativo.");
          const answer = args[1];
          if (answer === undefined) return reply(`❌ Use \`${ctx.prefixo || "!"}aki <número>\``);
          const data = await jget(`${BASE}/answer?id=${encodeURIComponent(sessionId)}&answer=${encodeURIComponent(answer)}&Token=${TOKEN}`);
          if (!data?.ok) return reply(`❌ Erro: ${data?.error?.message || "Falha desconhecida."}`);
          if (data.win) {
            sessions.delete(userKey);
            await enviarConfirmacao(ctx, data, userKey);
          } else {
            await enviarPergunta(ctx, data);
          }
          break;
        }

        case "confirmar": {
          const pend = pending.get(userKey);
          const resp = (args[1] || "").toLowerCase();
          if (!pend) return enviarMenu(ctx, "⚠️ Nenhuma confirmação pendente.");

          const acertou = resp === "sim";
          const number  = ctx.autorNumber;
          akinatorSalvar(number, acertou, pend.guess?.name, pend.step);
          pending.delete(userKey);

          if (acertou) {
            await reply(`🎉 *Boa! O Gênio acertou!* 🧞‍♂️✅\n\nPersonagem: *${pend.guess?.name || "?"}*`);
          } else {
            await reply(`😅 *Que pena, o Gênio errou dessa vez!* ❌\n\nVocê venceu o Gênio! 🏆`);
          }
          await enviarPosVitoria(ctx);
          break;
        }

        case "back": {
          if (!sessionId) return enviarMenu(ctx, "⚠️ Você não tem um jogo ativo.");
          const data = await jget(`${BASE}/back?id=${encodeURIComponent(sessionId)}&Token=${TOKEN}`);
          if (!data?.ok) return reply(`❌ Erro ao voltar: ${data?.error?.message || "Falha desconhecida."}`);
          await enviarPergunta(ctx, data);
          break;
        }

        case "status": {
          if (!sessionId) return enviarMenu(ctx, "⚠️ Você não tem um jogo ativo.");
          const data = await jget(`${BASE}/status?id=${encodeURIComponent(sessionId)}&Token=${TOKEN}`);
          if (!data?.ok) return reply(`❌ Erro: ${data?.error?.message || "Falha desconhecida."}`);
          const pct = normPct(data.progress);
          const body =
            `📊 *Status do Akinator*\n\n` +
            `*Pergunta ${Number(data.step ?? 0) + 1}:* ${data.question}\n\n` +
            `${barra(pct)} ${pct}%\n` +
            `_${labelProgresso(pct)}_`;
          const botoes = [];
          const respostas = listaRespostas(ctx.prefixo || "!", data.answers || []);
          if (respostas) botoes.push(respostas);
          botoes.push(listaControles(ctx.prefixo || "!"));
          await enviarListasAkinator(ctx, { body, footer: "🩷 Rayssa MD — Akinator 💎 VIP", botoes });
          break;
        }

        case "historico":
        case "hist":
        case "stats": {
          await enviarHistorico(ctx);
          break;
        }

        case "end":
        case "stop": {
          if (!sessionId) return reply("⏹️ Nenhuma partida ativa.");
          const data = await jget(`${BASE}/end?id=${encodeURIComponent(sessionId)}&Token=${TOKEN}`);
          sessions.delete(userKey);
          pending.delete(userKey);
          if (data?.ok) await reply("⏹️ Partida encerrada com sucesso.");
          else await reply("⚠️ Sessão encerrada localmente.");
          break;
        }

        case "restart": {
          let url = `${BASE}/restart?Token=${TOKEN}`;
          if (sessionId) url += `&id=${encodeURIComponent(sessionId)}`;
          if (args[1])   url += `&region=${encodeURIComponent(args[1])}`;
          const data = await jget(url);
          if (!data?.ok) return reply(`❌ Erro ao reiniciar: ${data?.error?.message || "Falha."}`);
          sessions.set(userKey, data.id);
          pending.delete(userKey);
          await enviarPergunta(ctx, data);
          break;
        }

        default:
          await enviarMenu(ctx);
      }
    } catch (e) {
      console.error("[Akinator] erro:", e);
      await reply("❌ Ocorreu um erro ao comunicar com a API do Akinator.");
    }
  },
};
