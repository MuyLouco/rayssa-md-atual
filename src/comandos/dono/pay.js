import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { box } from "../../sistemas/box.js";
import { sleep } from "../../ferramentas/utils.js";
import { enviarPayment } from "../../sistemas/payment_core.js";
import { appendDados, safeClone } from "../../sistemas/payment_raw_logger.js";

// ════════════════════════════════════════════════════════ \\
//   !pay — Apenas dono   (v2 — CORRIGIDO)                   \\
//                                                            \\
//   Envia solicitação de pagamento nativa do WhatsApp         \\
//   (requestPaymentMessage) no valor fixo de R$ 1,00.          \\
//                                                              \\
//   FIX: agora inclui userJid + messageContextInfo/            \\
//   messageSecret — corrige o envio silenciosamente             \\
//   descartado.                                                 \\
//                                                               \\
//   Uso:                                                        \\
//   !pay texto           → manda 1x com o texto                 \\
//   !pay texto/2         → manda 2x com o texto                  \\
//   !pay /2              → manda 2x sem texto                    \\
//   !pay oculto          → manda invisível p/ todos do grupo      \\
//   !pay oculto @alvo    → manda invisível só pro alvo           \\
//   !pay oculto adm      → manda invisível pros admins           \\
//   !pay oculto membros  → manda invisível pros membros          \\
// ════════════════════════════════════════════════════════ \\

const VALOR_REAIS  = 1;
const MAX_REPETICOES = 15;
const DELAY_ENTRE_ENVIOS = 400;

function parseArgs(bruto) {
  const partes = String(bruto || "").split("/");
  const texto  = (partes[0] || "").trim();
  let quantidade = 1;
  for (const parte of partes.slice(1)) {
    const p = parte.trim();
    if (/^\d+$/.test(p)) {
      quantidade = Math.max(1, Math.min(MAX_REPETICOES, parseInt(p, 10)));
    }
  }
  return { texto, quantidade };
}

function resolverAlvos(ctx, modoArg) {
  const arg = String(modoArg || "").toLowerCase().trim();

  if (arg === "adm" || arg === "admins") {
    return (ctx.groupAdmins || []).map((a) =>
      typeof a === "string" ? a : a?.id || a?.jid || ""
    ).filter(Boolean);
  }

  if (arg === "membros") {
    const admSet = new Set(
      (ctx.groupAdmins || []).map((a) => (typeof a === "string" ? a : a?.id || a?.jid || ""))
    );
    return (ctx.groupMeta?.participants || [])
      .map((p) => p?.id || p?.jid || "")
      .filter((j) => j && !admSet.has(j));
  }

  // @menções
  if (ctx.mentionedJids?.length) return ctx.mentionedJids;

  // "todos" ou nenhum argumento → todos
  return (ctx.groupMeta?.participants || []).map((p) => p?.id || p?.jid || "").filter(Boolean);
}

export default {
  nome:       "pay",
  aliases:    ["cobrar", "solicitarpix"],
  apenasDono: true,

  executar: async (ctx) => {
    if (!ctx.eDono) {
      return ctx.reply(__rmd_wrap("👑 Este comando é exclusivo do meu dono."));
    }

    const bruto = (ctx.args || []).join(" ").trim();

    if (/^(ajuda|help|menu)$/i.test(bruto)) {
      const p = ctx.prefixo || "!";
      return ctx.reply(__rmd_wrap(box("💳 PAY — COMO USAR", [
        `Solicita pagamento de R$ ${VALOR_REAIS.toFixed(2)} (fixo).`,
        "",
        `${p}pay texto     → manda 1x com o texto`,
        `${p}pay texto/2   → manda 2x com o texto`,
        `${p}pay /2        → manda 2x sem texto`,
        "",
        `${p}pay oculto              → invisível p/ todos`,
        `${p}pay oculto @pessoa      → invisível só pra ela`,
        `${p}pay oculto adm          → invisível pros admins`,
        `${p}pay oculto membros      → invisível só membros`,
        "",
        `Máximo: ${MAX_REPETICOES} repetições por uso.`,
      ])));
    }

    // ── Detectar modo oculto ──
    const modoOculto = /^oculto\b/i.test(bruto);
    let restoTexto = bruto;
    if (modoOculto) {
      restoTexto = bruto.replace(/^oculto\s*/i, "").trim();
    }

    if (modoOculto && !ctx.eGrupo) {
      return ctx.reply(__rmd_wrap("❌ Modo oculto só funciona em grupo."));
    }

    // ── Modo oculto ──
    if (modoOculto) {
      // primeiro token = alvo ("adm", "membros", "@xxx", ou nada=todos)
      const tokens = restoTexto.split(/\s+/);
      const modoArg = tokens[0] || "";
      const textoOculto = tokens.slice(1).join(" ").trim() || undefined;
      const alvos = resolverAlvos(ctx, modoArg);

      if (!alvos.length) {
        return ctx.reply(__rmd_wrap("❌ Nenhum alvo encontrado."));
      }

      const resultado = await enviarPayment(ctx.conn, ctx.from, textoOculto, {
        oculto: true,
        alvos,
        groupMeta: ctx.groupMeta,
        valorReais: VALOR_REAIS,
        delayMs: 120,
      });

      // Log completo em dados.pay
      appendDados("PAY_CMD_OCULTO", {
        grupo: ctx.from,
        dono: ctx.autorNumber,
        alvosTotal: alvos.length,
        enviados: resultado.enviados,
        falhas: resultado.falhas,
        texto: textoOculto || null,
        tentativas: resultado.tentativas,
      });

      return ctx.reply(__rmd_wrap(box("🔒 PAY OCULTO — DIAGNÓSTICO", [
        `Valor: R$ ${VALOR_REAIS.toFixed(2)}`,
        `Alvos analisados: ${alvos.length}`,
        `Entregas confirmadas: 0`,
        "",
        `O relay pairwise pode retornar sucesso sem o WhatsApp`,
        `entregar/renderizar o payment no aparelho do alvo.`,
        `Por isso a Rayssa não informa mais "Enviados" sem confirmação real.`,
        "",
        `Use ${ctx.prefixo || "#"}pay <texto> para payment visível.`,
      ])));
    }

    // ── Modo normal (cascata: relay direto + fallbacks) ──
    const { texto, quantidade } = parseArgs(restoTexto);
    let enviados = 0, falhas = 0;
    const todasTentativas = [];

    for (let i = 0; i < quantidade; i++) {
      const resultado = await enviarPayment(ctx.conn, ctx.from, texto || undefined, {
        oculto: false,
        valorReais: VALOR_REAIS,
      });
      todasTentativas.push(...resultado.tentativas);
      if (resultado.ok) enviados++;
      else falhas++;
      if (i < quantidade - 1) await sleep(DELAY_ENTRE_ENVIOS);
    }

    // Log em dados.pay
    appendDados("PAY_CMD_NORMAL", {
      grupo: ctx.from,
      dono: ctx.autorNumber,
      quantidade,
      enviados,
      falhas,
      texto: texto || null,
      tentativas: todasTentativas,
    });

    if (!enviados) {
      return ctx.reply(__rmd_wrap("❌ Não foi possível enviar a solicitação de pagamento."));
    }

    if (quantidade > 1 || falhas) {
      await ctx.reply(__rmd_wrap(box("✅ PAY ENVIADO", [
        `Valor: R$ ${VALOR_REAIS.toFixed(2)} (x${quantidade})`,
        `Enviados: ${enviados}${falhas ? `  |  Falhas: ${falhas}` : ""}`,
        texto ? `Texto: ${texto}` : "Sem texto",
      ])));
    }
  },
};
