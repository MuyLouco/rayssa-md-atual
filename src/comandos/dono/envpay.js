import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { box } from "../../sistemas/box.js";
import { enviarPayment } from "../../sistemas/payment_core.js";
import {
  obterPaymentCapturado,
  ultimoPaymentDoGrupo,
  appendDados,
  safeClone,
  detectarPayment,
} from "../../sistemas/payment_raw_logger.js";

// ════════════════════════════════════════════════════════ \\
//   !envpay — Apenas dono   (v1)                            \\
//                                                            \\
//   Encaminha payment INVISÍVEL capturado pelo sistema         \\
//   de antipayment. Reproduz o payment em modo pairwise,       \\
//   invisível para todos no grupo, e gera dados detalhados      \\
//   em dados.pay.                                                \\
//                                                                \\
//   Uso:                                                         \\
//     • Marque (reply) a mensagem do payment invisível e          \\
//       escreva !envpay                                           \\
//     • Sem reply: encaminha o ÚLTIMO payment invisível            \\
//       capturado no grupo                                         \\
//     • !envpay @alvo — envia só para o alvo                      \\
//     • !envpay adm   — envia só pros admins                      \\
//     • !envpay membros — envia só pros membros                   \\
//     • !envpay info  — mostra info do último payment capturado    \\
// ════════════════════════════════════════════════════════ \\

function resolverAlvos(ctx, arg) {
  const a = String(arg || "").toLowerCase().trim();

  if (a === "adm" || a === "admins") {
    return (ctx.groupAdmins || [])
      .map((x) => (typeof x === "string" ? x : x?.id || x?.jid || ""))
      .filter(Boolean);
  }

  if (a === "membros") {
    const admSet = new Set(
      (ctx.groupAdmins || []).map((x) => (typeof x === "string" ? x : x?.id || x?.jid || ""))
    );
    return (ctx.groupMeta?.participants || [])
      .map((p) => p?.id || p?.jid || "")
      .filter((j) => j && !admSet.has(j));
  }

  if (ctx.mentionedJids?.length) return ctx.mentionedJids;

  // Todos
  return (ctx.groupMeta?.participants || [])
    .map((p) => p?.id || p?.jid || "")
    .filter(Boolean);
}

export default {
  nome:       "envpay",
  aliases:    ["encaminharpay", "fwdpay", "relaypay"],
  apenasDono: true,

  executar: async (ctx) => {
    if (!ctx.eDono) {
      return ctx.reply(__rmd_wrap("👑 Este comando é exclusivo do meu dono."));
    }

    if (!ctx.eGrupo) {
      return ctx.reply(__rmd_wrap("❌ Este comando só funciona em grupo."));
    }

    const bruto = (ctx.args || []).join(" ").trim();

    // ── INFO ──
    if (/^(info|status|ver)$/i.test(bruto)) {
      const cap = ultimoPaymentDoGrupo(ctx.from);
      if (!cap) {
        return ctx.reply(__rmd_wrap("📭 Nenhum payment invisível capturado neste grupo ainda."));
      }
      return ctx.reply(__rmd_wrap(box("📋 ÚLTIMO PAYMENT CAPTURADO", [
        `ID: ${cap.id || "?"}`,
        `Autor: ${cap.autorNumero || "?"}`,
        `Tipo: ${cap.tipoDetectado || "?"}`,
        `Invisível: ${cap.invisivel ? "SIM" : "não"}`,
        `Envelope vazio: ${cap.envelopeVazio ? "SIM" : "não"}`,
        `Motivos: ${(cap.motivosDeteccao || []).join(", ") || "?"}`,
        `Timestamp: ${cap.messageTimestamp || "?"}`,
        `Keys msg: ${JSON.stringify(cap.messageKeys || [])}`,
        `Nodes de payment: ${(cap.paymentNodes || []).map((n) => n.chave).join(", ") || "nenhum"}`,
      ])));
    }

    // ── Localizar o payment capturado ──
    let capturado = null;

    // 1) via reply (citação)
    if (ctx.temCitacao && ctx.quotedId) {
      capturado = obterPaymentCapturado(ctx.quotedId);
    }

    // 2) fallback: último do grupo
    if (!capturado) {
      capturado = ultimoPaymentDoGrupo(ctx.from);
    }

    if (!capturado) {
      return ctx.reply(
        __rmd_wrap(
          "❌ Nenhum payment invisível encontrado.\n\n" +
          "• Responda (reply) uma mensagem de payment invisível, ou\n" +
          "• Envie um payment invisível pelo outro bot primeiro."
        )
      );
    }

    // ── Resolver alvos ──
    const alvoArg = bruto.replace(/^(info|status|ver)\s*/i, "").trim();
    const alvos = resolverAlvos(ctx, alvoArg);

    if (!alvos.length) {
      return ctx.reply(__rmd_wrap("❌ Nenhum alvo encontrado no grupo."));
    }

    // ── Construir texto da nota (usa dados do payment original) ──
    let textoNota = undefined;
    if (capturado.paymentNodes?.length) {
      const noteNode = capturado.paymentNodes.find(
        (n) => n.caminho?.includes("noteMessage") || n.caminho?.includes("text")
      );
      if (noteNode?.valor?.text) textoNota = noteNode.valor.text;
      if (!textoNota && noteNode?.valor?.extendedTextMessage?.text) {
        textoNota = noteNode.valor.extendedTextMessage.text;
      }
    }

    await ctx.reply(
      __rmd_wrap(
        `⏳ Encaminhando payment invisível para ${alvos.length} participante(s)...`
      )
    );

    // ── Diagnóstico do envelope capturado ──
    // Um registro "No session found to decrypt message" não contém o payload
    // original do payment. Portanto não existe conteúdo suficiente para
    // reconstruir/encaminhar fielmente a mensagem.
    const temPayloadUtil =
      Array.isArray(capturado.paymentNodes) &&
      capturado.paymentNodes.length > 0 &&
      !capturado.envelopeVazio;

    const resultado = {
      ok: false,
      total: alvos.length,
      enviados: 0,
      falhas: alvos.length,
      tentativas: alvos.map((alvo) => ({
        alvo,
        metodo: "diagnostico-envpay",
        ok: false,
        entregue: false,
        motivo: temPayloadUtil
          ? "Reenvio oculto não executado; relay pairwise não possui confirmação confiável de entrega."
          : "Envelope capturado sem payload descriptografado; impossível reconstruir o payment original.",
      })),
      diagnostico: true,
      temPayloadUtil,
    };

    // ── Gerar dados completos em dados.pay ──
    const dadosEncaminhamento = {
      grupo: ctx.from,
      nomeGrupo: ctx.nomeGrupo || null,
      dono: ctx.autorNumber,
      comando: "envpay",
      paymentOriginal: {
        id: capturado.id,
        autor: capturado.autorNumero,
        tipoDetectado: capturado.tipoDetectado,
        invisivel: capturado.invisivel,
        envelopeVazio: capturado.envelopeVazio,
        motivosDeteccao: capturado.motivosDeteccao,
        messageKeys: capturado.messageKeys,
        key: capturado.key,
        messageContextInfo: capturado.messageContextInfo,
        deviceListMetadata: capturado.deviceListMetadata,
        paymentNodes: capturado.paymentNodes,
        messageTimestamp: capturado.messageTimestamp,
        messageStubType: capturado.messageStubType,
        messageStubParameters: capturado.messageStubParameters,
        pushName: capturado.pushName,
        rawEnvelope: capturado.rawEnvelope,
      },
      encaminhamento: {
        totalAlvos: alvos.length,
        enviados: resultado.enviados,
        falhas: resultado.falhas,
        textoNota: textoNota || null,
        alvos,
        tentativas: resultado.tentativas,
      },
      debug: {
        botJid: ctx.botJid,
        botNumber: ctx.botNumber,
        temCitacao: ctx.temCitacao,
        quotedId: ctx.quotedId || null,
        usouFallbackUltimo: !ctx.temCitacao || !ctx.quotedId || !obterPaymentCapturado(ctx.quotedId),
        caminhos: capturado.caminhos,
        topKeys: capturado.topKeys,
        rawMessage: capturado.rawMessage,
      },
    };

    appendDados("ENVPAY_ENCAMINHAMENTO", dadosEncaminhamento);

    // ── Resposta ──
    const linhas = [
      `Payment original: id=${capturado.id || "?"} autor=${capturado.autorNumero || "?"}`,
      `Tipo: ${capturado.tipoDetectado || "?"}`,
      `Invisível: ${capturado.invisivel ? "SIM" : "não"}${capturado.motivosDeteccao?.includes("request-payment-pairwise") ? " (pairwise)" : ""}`,
      "",
      `Alvos: ${alvos.length}`,
      `Entregas confirmadas: ${resultado.enviados}`,
      textoNota ? `Texto recuperado: ${textoNota}` : "Payload original: não recuperado",
      "",
      resultado.temPayloadUtil
        ? "O conteúdo foi identificado, mas o reenvio oculto não tem confirmação real de entrega."
        : "O registro capturado é um stub indecifrável; não há payment para reconstruir.",
      "",
      `📄 Diagnóstico completo salvo em dados.pay`,
    ];

    await ctx.reply(__rmd_wrap(box("🔎 ENVPAY — DIAGNÓSTICO", linhas)));
  },
};
