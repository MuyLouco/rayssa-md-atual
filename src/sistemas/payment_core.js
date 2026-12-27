import {
  generateWAMessageFromContent,
  generateMessageIDV2,
  jidNormalizedUser,
} from "../lib/baileys.js";
import { logger } from "../ferramentas/logger.js";
import { randomBytes } from "node:crypto";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — sistemas/payment_core.js  (v1)              \\
//                                                           \\
//   Núcleo de MONTAGEM e ENVIO de payment nativo.            \\
//   Corrige os dois motivos principais do pay não enviar:      \\
//     1) generateWAMessageFromContent sem userJid                \\
//     2) Envelope requestPaymentMessage incompleto               \\
//   + modo oculto/pairwise para enviar como payment invisível.    \\
// ════════════════════════════════════════════════════════ \\

const SNET = "@s.whatsapp.net";

function getUserJid(conn) {
  const raw = conn?.user?.id;
  if (!raw) return undefined;
  return typeof jidNormalizedUser === "function"
    ? jidNormalizedUser(raw)
    : String(raw);
}

function montarConteudoPagamento(texto, valorReais = 1) {
  const amount1000 = valorReais * 1000;
  const moeda = "BRL";

  // messageSecret aleatório (32 bytes) — sem isso o servidor
  // descarta o relay do requestPaymentMessage silenciosamente.
  const messageSecret = randomBytes(32);

  const conteudo = {
    requestPaymentMessage: {
      currencyCodeIso4217: moeda,
      amount1000,
      requestFrom: `0${SNET}`,
      expiryTimestamp: 0,
      amount: {
        value: amount1000,
        offset: 1000,
        currencyCode: moeda,
      },
      background: undefined,
    },
    messageContextInfo: {
      messageSecret,
      deviceListMetadata: {},
      deviceListMetadataVersion: 2,
    },
  };

  if (texto) {
    conteudo.requestPaymentMessage.noteMessage = {
      extendedTextMessage: { text: texto },
    };
  }

  return conteudo;
}

/**
 * Envia payment para o grupo/JID.
 * @param {Object} conn - sock Baileys
 * @param {string} jid  - destino (grupo ou PV)
 * @param {string} texto - texto da nota (opcional)
 * @param {Object} opts  - { oculto, alvos[], groupMeta, valorReais, delayMs }
 * @returns {{ ok, total, enviados, falhas, tentativas[] }}
 */
async function enviarPayment(conn, jid, texto, opts = {}) {
  const userJid = getUserJid(conn);
  const valorReais = opts.valorReais || 1;
  const conteudoMsg = montarConteudoPagamento(texto, valorReais);
  const tentativas = [];
  let enviados = 0;
  let falhas = 0;
  const total = opts.oculto ? (opts.alvos?.length || 0) : 1;

  async function tentarRelay(destJid, participantOpt) {
    const msgId =
      typeof generateMessageIDV2 === "function"
        ? generateMessageIDV2(conn.user?.id)
        : undefined;
    const msg = generateWAMessageFromContent(destJid, conteudoMsg, { userJid });
    if (msgId) msg.key.id = msgId;
    const relayOpts = { messageId: msg.key.id };
    if (participantOpt) relayOpts.participant = participantOpt;
    await conn.relayMessage(destJid, msg.message, relayOpts);
    return { via: participantOpt ? "relay-pairwise" : "relay-direto", msgId: msg.key.id };
  }

  async function tentarSendMsg(destJid, participantOpt) {
    const sendContent = { text: texto || "💳 Pagamento", mentions: [] };
    // sendMessage não suporta requestPaymentMessage diretamente;
    // mas tenta como fallback final se relay falhar
    const sendOpts = {};
    if (participantOpt) sendOpts.participant = participantOpt;
    const res = await conn.sendMessage(destJid, sendContent, sendOpts);
    return { via: "sendMessage-fallback", msgId: res?.key?.id || "?" };
  }

  // ── MODO NORMAL ──
  if (!opts.oculto) {
    const cascata = [
      { nome: "relay-direto", fn: () => tentarRelay(jid) },
      { nome: "relay-pairwise-{jid,count:0}", fn: () => tentarRelay(jid, { jid: userJid, count: 0 }) },
    ];

    for (const c of cascata) {
      try {
        const r = await c.fn();
        tentativas.push({ metodo: c.nome, ok: true, ...r });
        enviados++;
        break;
      } catch (e) {
        tentativas.push({ metodo: c.nome, ok: false, erro: e?.message || String(e) });
      }
    }
    if (!enviados) falhas++;

    return { ok: enviados > 0, total: 1, enviados, falhas, tentativas };
  }

  // ── MODO OCULTO / PAIRWISE ──
  // Não tratamos "relayMessage resolveu sem erro" como entrega real.
  // O WhatsApp pode aceitar o frame e descartá-lo/ignorar a renderização no
  // cliente, especialmente com requestPaymentMessage pairwise em grupos/LID.
  //
  // Por segurança e para evitar relatório falso, o modo oculto fica somente
  // diagnóstico: nenhuma mensagem invisível é disparada para os membros.
  const alvos = opts.alvos || [];
  for (const alvoJid of alvos) {
    tentativas.push({
      alvo: alvoJid,
      metodo: "pairwise-diagnostico",
      ok: false,
      entregue: false,
      motivo:
        "Modo oculto não envia payload: relay aceito não comprova entrega/renderização no WhatsApp.",
    });
  }

  return {
    ok: false,
    total: alvos.length,
    enviados: 0,
    falhas: alvos.length,
    tentativas,
    diagnostico: true,
    motivo:
      "Não existe confirmação confiável de entrega para requestPaymentMessage pairwise/oculto.",
  };
}

export { enviarPayment, montarConteudoPagamento, getUserJid };
