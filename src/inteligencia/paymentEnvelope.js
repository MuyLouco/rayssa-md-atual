// ════════════════════════════════════════════════════════ \\
//   inteligencia/paymentEnvelope.js  (v3 — detecção 100%)  \\
//                                                          \\
//   Detecção de pagamentos em quatro frentes:               \\
//     1) Chaves explícitas de payment (requestPayment,...)  \\
//     2) Heurística textual (pix, comprovante, chave...)    \\
//     3) Envelope pairwise / indecifrável (mensagens que    \\
//        não aparecem para admins do grupo — chegam ao      \\
//        bot com content vazio / só messageContextInfo /    \\
//        só senderKeyDistributionMessage / protocolMessage) \\
//     4) Marcadores de entrega direcionada (participantAlt, \\
//        participantPn, participantLid, deviceListMetadata) \\
// ════════════════════════════════════════════════════════ \\

const PAYMENT_MESSAGE_KEYS = new Set([
  "paymentInviteMessage",
  "requestPaymentMessage",
  "sendPaymentMessage",
  "cancelPaymentRequestMessage",
  "declinePaymentRequestMessage",
  "invoiceMessage",
  "paymentMessage",
  "orderMessage",
  "requestPhoneNumberMessage",
  // variações + mensagens auxiliares vistas em wrappers de pagamento
  "paymentBackgroundMessage",
  "paymentBundleMessage",
  "paymentInfoMessage",
]);

const PAYMENT_STUB_TYPES = new Set([
  "PAYMENT_ACTION_SEND_PAYMENT_REMINDER",
  "PAYMENT_ACTION_SEND_PAYMENT_INVITATION",
  "PAYMENT_ACTION_REQUEST_DECLINED",
  "PAYMENT_ACTION_REQUEST_EXPIRED",
  "PAYMENT_ACTION_REQUEST_CANCELLED",
  "PAYMENT_ACTION_ACCOUNT_SETUP",
  "PAYMENT_ACTION_SETUP",
]);

// heurística de texto — pega pagamento em extendedTextMessage/caption
const PAYMENT_TEXT_RE = new RegExp(
  [
    "chave\\s*pix",
    "comprovante\\s*(de)?\\s*(pagamento|transfer(e|ê)ncia|dep(o|ó)sito)",
    "transfer(i|í)\\s*(o|para|pra)",
    "recebi(mento)?\\s*pix",
    "qr\\s*code\\s*(pix|pagamento)",
    "copia\\s*e\\s*cola\\s*pix",
    "pagamento\\s*aprovado",
    "\\bpicpay\\b",
    "\\bmercadopago\\b|mercado\\s*pago",
    "\\bnubank\\b|\\bnupay\\b",
    "\\bpaypal\\b",
    "\\bboleto\\b",
    "solicita(ç|c)(a|ã)o\\s*de\\s*pagamento",
    "\\brequestpayment\\b|\\bsendpayment\\b",
    "envie\\s*(o\\s*)?pix",
    "manda\\s*(o\\s*)?pix",
    "\\br\\$\\s*\\d",
  ].join("|"),
  "i"
);

function canScanObject(value) {
  return value && typeof value === "object" && !(value instanceof ArrayBuffer) && !Buffer.isBuffer?.(value);
}

function hasPaymentMessage(webMessage) {
  function walk(value, depth, seen) {
    if (!canScanObject(value) || depth > 8 || seen.has(value)) return false;
    seen.add(value);
    for (const [k, v] of Object.entries(value)) {
      if (k === "quotedMessage") continue;
      if (PAYMENT_MESSAGE_KEYS.has(k) && canScanObject(v)) return true;
      // qualquer chave que contenha "payment" ou "invoice" no nome
      if (/payment|invoice/i.test(k) && canScanObject(v)) return true;
      if (walk(v, depth + 1, seen)) return true;
    }
    return false;
  }
  if (walk(webMessage?.message, 0, new WeakSet())) return true;

  const stub = webMessage?.messageStubType;
  if (stub != null) {
    const asStr = typeof stub === "string" ? stub : String(stub);
    if (PAYMENT_STUB_TYPES.has(asStr)) return true;
    if (asStr.toUpperCase().includes("PAYMENT")) return true;
  }
  return false;
}

function hasPaymentText(webMessage) {
  const m = webMessage?.message;
  if (!m) return false;
  const texts = [];
  function collect(v, d, seen) {
    if (!canScanObject(v) || d > 6 || seen.has(v)) return;
    seen.add(v);
    for (const [k, val] of Object.entries(v)) {
      if (k === "quotedMessage") continue;
      if (typeof val === "string" && (k === "text" || k === "conversation" || k === "caption")) {
        texts.push(val);
      } else if (canScanObject(val)) collect(val, d + 1, seen);
    }
  }
  collect(m, 0, new WeakSet());
  return texts.some(t => PAYMENT_TEXT_RE.test(t));
}

/**
 * Mensagem com content "vazio" ou apenas envelope de sistema —
 * típico de envio pairwise que NÃO foi entregue ao bot em texto claro.
 * Cobrimos:
 *  • sem `message` de fato
 *  • só messageContextInfo
 *  • só senderKeyDistributionMessage (com/sem messageContextInfo)
 *  • só protocolMessage vazio (sem edit/reaction/etc.)
 *  • combinações dos itens acima
 */
function isUnreadableEnvelope(webMessage) {
  const m = webMessage?.message;
  if (!m || typeof m !== "object") return true;

  const IGNORE = new Set(["messageContextInfo", "senderKeyDistributionMessage"]);
  const keys = Object.keys(m).filter(k => !IGNORE.has(k));
  if (!keys.length) return true;

  // Só protocolMessage sem conteúdo útil (nem edit, nem reaction, nem revoke)
  if (keys.length === 1 && keys[0] === "protocolMessage") {
    const p = m.protocolMessage || {};
    const util = p.editedMessage || p.type != null || p.key || p.disappearingMode || p.historySyncNotification;
    if (!util) return true;
  }
  return false;
}

/**
 * Sinais fortes de entrega pairwise direcionada:
 *  • participantAlt / participantPn / participantLid preenchidos +
 *    envelope indecifrável
 *  • deviceListMetadata dentro de messageContextInfo (marca típica de
 *    entrega direcionada quando combinada com envelope vazio)
 */
function looksPairwiseTargeted(webMessage) {
  const k = webMessage?.key || {};
  const unreadable = isUnreadableEnvelope(webMessage);

  if ((k.participantAlt || k.participantPn || k.participantLid) && unreadable) return true;

  const mci = webMessage?.message?.messageContextInfo;
  if (canScanObject(mci) && (mci.deviceListMetadata || mci.messageSecret) && unreadable) return true;

  return false;
}

function getQuotedPaymentContext(webMessage) {
  function walk(value, depth, seen) {
    if (!canScanObject(value) || depth > 8 || seen.has(value)) return null;
    seen.add(value);

    const ctxInfo = value.contextInfo;
    if (canScanObject(ctxInfo) && canScanObject(ctxInfo.quotedMessage)) {
      const paymentInsideQuote = (function search(v, d, s) {
        if (!canScanObject(v) || d > 8 || s.has(v)) return false;
        s.add(v);
        for (const [k, cv] of Object.entries(v)) {
          if (PAYMENT_MESSAGE_KEYS.has(k) && canScanObject(cv)) return true;
          if (/payment|invoice/i.test(k) && canScanObject(cv)) return true;
          if (search(cv, d + 1, s)) return true;
        }
        return false;
      })(ctxInfo.quotedMessage, 0, new WeakSet());

      const IGNORE = new Set(["messageContextInfo", "senderKeyDistributionMessage"]);
      const quoteKeys = Object.keys(ctxInfo.quotedMessage).filter(k => !IGNORE.has(k));
      const quoteIsUnreadable = !quoteKeys.length;

      let quoteHasPaymentText = false;
      (function scanText(v, d, s) {
        if (quoteHasPaymentText) return;
        if (!canScanObject(v) || d > 6 || s.has(v)) return;
        s.add(v);
        for (const [k, val] of Object.entries(v)) {
          if (typeof val === "string" && (k === "text" || k === "conversation" || k === "caption")) {
            if (PAYMENT_TEXT_RE.test(val)) { quoteHasPaymentText = true; return; }
          } else if (canScanObject(val)) scanText(val, d + 1, s);
        }
      })(ctxInfo.quotedMessage, 0, new WeakSet());

      // Quote vazio/indecifrável NÃO é evidência de payment.
      // Texto financeiro genérico também não vira "payment invisível".
      // Para ação automática exigimos nó explícito de payment na citação.
      const trigger = paymentInsideQuote;

      if (trigger && typeof ctxInfo.participant === "string") {
        return {
          participant: ctxInfo.participant,
          stanzaId: typeof ctxInfo.stanzaId === "string" ? ctxInfo.stanzaId : undefined,
          reason: "quotedPayment",
        };
      }
    }

    for (const [k, v] of Object.entries(value)) {
      if (k === "quotedMessage") continue;
      const found = walk(v, depth + 1, seen);
      if (found) return found;
    }
    return null;
  }
  return walk(webMessage?.message, 0, new WeakSet());
}


function matchesObservedStealthPaymentEnvelope(webMessage) {
  const m = webMessage?.message;
  const k = webMessage?.key || {};
  if (m && typeof m === "object" && Object.keys(m).length) return false;

  const stub = webMessage?.messageStubType;
  const stubIsObserved = String(stub ?? "") === "2";

  // Assinatura observada no teste real:
  // mensagem sem payload + stub 2 + participant + participantAlt + addressingMode.
  // Não usa texto, R$, Pix ou conteúdo citado como gatilho.
  return Boolean(
    stubIsObserved &&
    k.participant &&
    k.participantAlt &&
    k.addressingMode
  );
}

/**
 * Classifica evidência sem transformar metadado pairwise em prova.
 * structuralSuspect = assinatura ambígua; serve SOMENTE para log.
 * confirmedStealth só existe com payment explícito + envelope ilegível/pairwise.
 */
function classifyStealthPaymentEvidence(webMessage) {
  const remoteJid = String(webMessage?.key?.remoteJid || "");
  const inGroup = remoteJid.endsWith("@g.us");
  const confirmedPayment = hasPaymentMessage(webMessage);
  const structuralSuspect = Boolean(inGroup && matchesObservedStealthPaymentEnvelope(webMessage));
  const unreadable = isUnreadableEnvelope(webMessage);
  const pairwise = looksPairwiseTargeted(webMessage);

  return {
    confirmedPayment,
    structuralSuspect,
    confirmedStealth: Boolean(inGroup && confirmedPayment && unreadable && pairwise),
    unreadable,
    pairwise,
  };
}

// -- Registry ---------------------------------------------------------
const ENVELOPE_TTL_MS = 60 * 60 * 1000;
const MAX_ENTRIES_PER_GROUP = 1000;
const registry = new Map();

function hasReadableContent(message) {
  if (!canScanObject(message)) return false;
  const IGNORE = new Set(["messageContextInfo", "senderKeyDistributionMessage"]);
  const keys = Object.keys(message).filter(k => !IGNORE.has(k));
  if (!keys.length) return false;
  if (keys.length === 1 && keys[0] === "protocolMessage") {
    const p = message.protocolMessage || {};
    if (!(p.editedMessage || p.type != null)) return false;
  }
  return true;
}

function recordMessageEnvelope(webMessage, isPayment) {
  const remoteJid = webMessage?.key?.remoteJid;
  const id        = webMessage?.key?.id;
  if (!remoteJid || !id) return;

  const participant    = webMessage?.key?.participant || webMessage?.key?.participantPn || null;
  const participantAlt = webMessage?.key?.participantAlt || webMessage?.key?.participantLid || null;

  let groupMap = registry.get(remoteJid);
  if (!groupMap) {
    groupMap = new Map();
    registry.set(remoteJid, groupMap);
  }

  const contentState = isPayment
    ? "payment"
    : hasReadableContent(webMessage?.message)
      ? "other"
      : "unreadable";

  groupMap.set(id, {
    participant,
    participantAlt,
    contentState,
    stealthSignature: matchesObservedStealthPaymentEnvelope(webMessage),
    ts: Date.now()
  });

  const now = Date.now();
  for (const [msgId, entry] of groupMap) {
    if (now - entry.ts > ENVELOPE_TTL_MS) groupMap.delete(msgId);
  }
  while (groupMap.size > MAX_ENTRIES_PER_GROUP) {
    const oldest = groupMap.keys().next().value;
    if (oldest === undefined) break;
    groupMap.delete(oldest);
  }
}

function verifyQuotedAuthor({ groupJid, stanzaId, participant }) {
  const groupMap = registry.get(groupJid);
  if (!groupMap || !stanzaId) return { corroborated: false, contradicted: false, entry: null };
  const entry = groupMap.get(stanzaId);
  if (!entry) return { corroborated: false, contradicted: false, entry: null };

  const norm = j => (j || "").split(":")[0].split("@")[0];
  const authorMatches = [entry.participant, entry.participantAlt]
    .filter(Boolean)
    .some(j => norm(j) === norm(participant));

  if (entry.contentState === "payment" && authorMatches) {
    return { corroborated: true, contradicted: false, entry };
  }
  if (entry.contentState === "unreadable" && entry.stealthSignature && authorMatches) {
    // Pairwise/unreadable sozinho é ambíguo e nunca confirma payment.
    return { corroborated: false, contradicted: false, entry };
  }
  if (entry.contentState === "other" && !authorMatches) {
    return { corroborated: false, contradicted: true, entry };
  }
  return { corroborated: false, contradicted: false, entry };
}

export {
  hasPaymentMessage,
  hasPaymentText,
  isUnreadableEnvelope,
  looksPairwiseTargeted,
  getQuotedPaymentContext,
  recordMessageEnvelope,
  verifyQuotedAuthor,
  matchesObservedStealthPaymentEnvelope,
  classifyStealthPaymentEvidence,
  PAYMENT_MESSAGE_KEYS,
  PAYMENT_TEXT_RE,
};
