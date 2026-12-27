import { bar } from "../nucleo/ui_visual.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — ajudantes/carregamento.js                  \\
//   Barra de carregamento "falsa" (otimista) que fica       \\
//   subindo sozinha enquanto uma tarefa demorada roda em    \\
//   segundo plano (busca, download, processamento etc).     \\
//   Usa edição de mensagem (Baileys `edit:`) — não spamma   \\
//   o chat com várias mensagens novas.                      \\
//                                                            \\
//   Uso básico:                                              \\
//     const carregando = criarCarregamento(ctx, {            \\
//       titulo: '𝐏𝐋𝐀𝐘', emoji: '🎵',                          \\
//     })                                                      \\
//     await carregando.iniciar('🔎 Buscando...')              \\
//     ... trabalho assíncrono ...                             \\
//     await carregando.concluir()   // ou .erro('msg')        \\
//     // ou: await carregando.remover() pra sumir com ela     \\
// ════════════════════════════════════════════════════════ \\

function criarCarregamento(ctx, {
  titulo         = "CARREGANDO",
  emoji          = "⏳",
  rodape         = "🩷 Rayssa MD",
  passoInicial   = 8,
  intervaloMs    = 650,
  incrementoMin  = 4,
  incrementoMax  = 12,
  tetoAutomatico = 92, // nunca chega em 100% sozinha — só quando .concluir() é chamado
  tamanhoBarra   = 12, // barrinha fina (▰▱) — ajusta o comprimento se quiser mais/menos fina
} = {}) {
  let pct        = passoInicial;
  let statusAtual = "";
  let finalizado  = false;
  let msgAtual    = null;
  let timer       = null;

  const montarTexto = (p, status) => {
    const linhaStatus = status ? `├› ${status}\n` : "";
    return (
      `╭━━━ ${emoji} ${titulo}\n` +
      `│\n` +
      linhaStatus +
      `├› ${bar(p, tamanhoBarra)}\n` +
      `│\n` +
      `╰› ${rodape}`
    );
  };

  async function _editar(p, status) {
    if (!msgAtual) return;
    try {
      await ctx.conn.sendMessage(ctx.jid, { text: montarTexto(p, status), edit: msgAtual.key });
    } catch { /* silencioso — não quebra o comando por causa da barrinha */ }
  }

  async function iniciar(statusInicial = "") {
    statusAtual = statusInicial;
    try {
      msgAtual = await ctx.conn.sendMessage(ctx.jid, { text: montarTexto(pct, statusAtual) }, { quoted: ctx.msg });
    } catch {
      msgAtual = null;
    }

    timer = setInterval(() => {
      if (finalizado || !msgAtual) return;
      pct = Math.min(tetoAutomatico, pct + (incrementoMin + Math.random() * (incrementoMax - incrementoMin)));
      _editar(pct, statusAtual);
    }, intervaloMs);

    return msgAtual;
  }

  // Atualiza status/porcentagem manualmente (ex: "baixando...", "convertendo...")
  async function atualizar(status, p) {
    statusAtual = status ?? statusAtual;
    if (typeof p === "number") pct = Math.max(pct, Math.min(100, p));
    await _editar(pct, statusAtual);
  }

  async function concluir(statusFinal = "✅ Concluído!") {
    finalizado = true;
    clearInterval(timer);
    await _editar(100, statusFinal);
  }

  async function erro(mensagemErro = "Ocorreu um erro.") {
    finalizado = true;
    clearInterval(timer);
    if (!msgAtual) return;
    try {
      await ctx.conn.sendMessage(ctx.jid, {
        text: `╭━━━ ❌ ${titulo}\n│\n├› ${mensagemErro}\n│\n╰› ${rodape}`,
        edit: msgAtual.key,
      });
    } catch {}
  }

  // Some com a mensagem de carregamento (útil quando o resultado final
  // já vem como uma mensagem/card separado logo em seguida)
  async function remover() {
    finalizado = true;
    clearInterval(timer);
    if (!msgAtual) return;
    try { await ctx.conn.sendMessage(ctx.jid, { delete: msgAtual.key }); } catch {}
  }

  return {
    iniciar, atualizar, concluir, erro, remover,
    get key() { return msgAtual?.key; },
  };
}

export { criarCarregamento };
