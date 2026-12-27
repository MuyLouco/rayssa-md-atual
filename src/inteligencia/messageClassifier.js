
// ════════════════════════════════════════════════════════
//   messageClassifier.js
//   Classificação completa de mensagens (estilo TAU+).
//   Detecta tipo cru E flags especiais (viewOnce, ephemeral,
//   edited, forwarded, payment, live location, system).
// ════════════════════════════════════════════════════════

const TIPO_PT = {
  conversation:                "texto",
  extendedTextMessage:         "texto",
  imageMessage:                "imagem",
  videoMessage:                "video",
  ptvMessage:                  "video",
  audioMessage:                "audio",
  pttMessage:                  "audio",
  documentMessage:             "documento",
  documentWithCaptionMessage:  "documento",
  stickerMessage:              "figurinha",
  contactMessage:              "contato",
  contactsArrayMessage:        "contato",
  locationMessage:             "localizacao_fixa",
  liveLocationMessage:         "localizacao_live",
  pollCreationMessage:         "enquete",
  pollCreationMessageV2:       "enquete",
  pollCreationMessageV3:       "enquete",
  buttonsResponseMessage:      "botao",
  templateButtonReplyMessage:  "botao",
  listResponseMessage:         "lista",
  interactiveResponseMessage:  "lista",
  reactionMessage:             "reacao",
  protocolMessage:             "sistema",
  senderKeyDistributionMessage:"sistema",
  messageContextInfo:          "sistema",
  requestPaymentMessage:       "payment",
  sendPaymentMessage:          "payment",
};

function unwrap(content) {
  let cur = content || {};
  let safety = 6;
  while (safety-- > 0) {
    if (cur.ephemeralMessage?.message)        { cur = cur.ephemeralMessage.message; continue; }
    if (cur.viewOnceMessage?.message)         { cur = cur.viewOnceMessage.message; continue; }
    if (cur.viewOnceMessageV2?.message)       { cur = cur.viewOnceMessageV2.message; continue; }
    if (cur.viewOnceMessageV2Extension?.message){cur = cur.viewOnceMessageV2Extension.message; continue;}
    if (cur.documentWithCaptionMessage?.message){cur = cur.documentWithCaptionMessage.message; continue;}
    if (cur.editedMessage?.message)           { cur = cur.editedMessage.message; continue; }
    break;
  }
  return cur;
}

function rawTypeOf(message) {
  if (!message) return null;
  for (const k of Object.keys(message)) {
    if (TIPO_PT[k] || k.endsWith("Message")) return k;
  }
  return null;
}

function classify(msg) {
  const top = msg?.message || {};
  const rawTop = rawTypeOf(top);
  const inner  = unwrap(top);
  const rawInner = rawTypeOf(inner);

  // payment SEMPRE prioritário — pode estar no top ou dentro de wrappers
  const hasPayment =
    !!top.requestPaymentMessage ||
    !!inner.requestPaymentMessage ||
    !!top.sendPaymentMessage ||
    !!inner.sendPaymentMessage;

  const tipo = TIPO_PT[rawInner] || TIPO_PT[rawTop] || "outro";

  return {
    rawType: rawInner || rawTop || null,
    tipo,
    unknownTopKeys: (rawInner || rawTop) ? [] : Object.keys(top || {}).slice(0, 20),
    flags: {
      payment:    hasPayment,
      viewOnce:   !!(top.viewOnceMessage || top.viewOnceMessageV2 || top.viewOnceMessageV2Extension),
      ephemeral:  !!top.ephemeralMessage,
      edited:     !!top.editedMessage || !!top.protocolMessage?.editedMessage,
      forwarded:  !!(inner.extendedTextMessage?.contextInfo?.isForwarded
                  || inner.imageMessage?.contextInfo?.isForwarded
                  || inner.videoMessage?.contextInfo?.isForwarded),
      reaction:   !!top.reactionMessage,
      system:     !!(top.protocolMessage || top.senderKeyDistributionMessage),
      liveLocation: !!inner.liveLocationMessage,
      fixedLocation:!!inner.locationMessage,
      list:       !!(top.listResponseMessage || top.interactiveResponseMessage),
      button:     !!(top.buttonsResponseMessage || top.templateButtonReplyMessage),
      poll:       !!(top.pollCreationMessage || top.pollCreationMessageV2 || top.pollCreationMessageV3),
    },
    inner,
  };
}

export { classify, unwrap, rawTypeOf, TIPO_PT };
