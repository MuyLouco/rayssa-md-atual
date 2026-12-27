import fs from "node:fs";
import path from "node:path";
import { logger } from "../ferramentas/logger.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — sistemas/payment_raw_logger.js  (v1)        \\
//                                                           \\
//   Captura RAW de PAYMENT INVISÍVEL (antipayment).          \\
//                                                            \\
//   • Intercepta TODA mensagem crua do messages.upsert.       \\
//   • Detecta assinatura de payment invisível:                 \\
//       - chaves requestPaymentMessage / paymentInviteMessage / \\
//         sendPaymentMessage / invoiceMessage / orderMessage     \\
//       - envelope pairwise SEM payload (stub 2 + participant +   \\
//         participantAlt + addressingMode)                        \\
//       - botões nativos review_and_pay                            \\
//   • Grava tudo em JSONL no arquivo `dados.pay` (raiz do bot).      \\
//   • Mantém um registry em memória (id -> envelope bruto) usado      \\
//     pelo comando !envpay para reencaminhar o payment invisível.      \\
// ════════════════════════════════════════════════════════ \\

const ARQUIVO_DADOS = process.env.PAYMENT_RAW_FILE
  ? path.resolve(process.env.PAYMENT_RAW_FILE)
  : path.resolve(process.cwd(), "dados.pay");

const REGISTRY_TTL_MS = 6 * 60 * 60 * 1000; // 6h
const REGISTRY_MAX = 3000;

const PAYMENT_KEYS = new Set([
  "requestPaymentMessage",
  "sendPaymentMessage",
  "paymentInviteMessage",
  "cancelPaymentRequestMessage",
  "declinePaymentRequestMessage",
  "invoiceMessage",
  "paymentMessage",
  "orderMessage",
  "paymentBackgroundMessage",
  "paymentBundleMessage",
  "paymentInfoMessage",
]);

// id -> { ts, capturado }
const registry = new Map();

// ── util ───────────────────────────────────────────────────────────
function isObj(v) {
  return v && typeof v === "object" && !Buffer.isBuffer?.(v) && !(v instanceof ArrayBuffer);
}

function safeClone(value, maxChars = 200000) {
  try {
    const s = JSON.stringify(value, (_k, v) => {
      if (Buffer.isBuffer?.(v)) return `«Buffer ${v.length}B:${v.toString("base64").slice(0, 512)}»`;
      if (isObj(v) && v.type === "Buffer" && Array.isArray(v.data)) {
        return `«Buffer ${v.data.length}B:${Buffer.from(v.data).toString("base64").slice(0, 512)}»`;
      }
      if (typeof v === "bigint") return String(v);
      if (typeof v === "function") return "«function»";
      if (v instanceof Uint8Array) return `«Uint8Array ${v.length}B:${Buffer.from(v).toString("base64").slice(0, 512)}»`;
      return v;
    });
    if (!s) return null;
    if (s.length > maxChars) return { __cortado: true, __tamanho: s.length, __trecho: s.slice(0, maxChars) };
    return JSON.parse(s);
  } catch (e) {
    return { __erroSerializacao: e?.message || String(e) };
  }
}

function walkPaths(root, maxDepth = 10) {
  const out = [];
  const seen = new WeakSet();
  (function walk(v, trilha, d) {
    if (!isObj(v) || d > maxDepth || seen.has(v)) return;
    seen.add(v);
    for (const [k, val] of Object.entries(v)) {
      const p = trilha ? `${trilha}.${k}` : k;
      out.push({ caminho: p, tipo: Array.isArray(val) ? "array" : typeof val });
      if (isObj(val)) walk(val, p, d + 1);
    }
  })(root, "", 0);
  return out;
}

function coletarPaymentNodes(message) {
  const achados = [];
  const seen = new WeakSet();
  (function walk(v, trilha, d) {
    if (!isObj(v) || d > 10 || seen.has(v)) return;
    seen.add(v);
    for (const [k, val] of Object.entries(v)) {
      const p = trilha ? `${trilha}.${k}` : k;
      if (PAYMENT_KEYS.has(k) || /payment|invoice|pix|order/i.test(k)) {
        achados.push({ chave: k, caminho: p, valor: safeClone(val, 40000) });
      }
      if (k === "buttons" && Array.isArray(val)) {
        for (const b of val) {
          if (b?.name) achados.push({ chave: `button:${b.name}`, caminho: `${p}[]`, valor: safeClone(b, 20000) });
        }
      }
      if (isObj(val)) walk(val, p, d + 1);
    }
  })(message, "", 0);
  return achados;
}

function extrairBotoes(message) {
  const out = [];
  const seen = new WeakSet();
  (function walk(v, d) {
    if (!isObj(v) || d > 10 || seen.has(v)) return;
    seen.add(v);
    if (Array.isArray(v.buttons)) {
      for (const b of v.buttons) if (b?.name) out.push(b.name);
    }
    for (const val of Object.values(v)) if (isObj(val)) walk(val, d + 1);
  })(message, 0);
  return out;
}

// ── detecção ───────────────────────────────────────────────────────
function envelopeVazio(msg) {
  const m = msg?.message;
  if (!isObj(m)) return true;
  const IGN = new Set(["messageContextInfo", "senderKeyDistributionMessage"]);
  return Object.keys(m).filter((k) => !IGN.has(k)).length === 0;
}

/**
 * Detecta payment (visível ou invisível).
 * Retorna { ehPayment, invisivel, motivos[], tipoDetectado }
 */
function detectarPayment(msg) {
  const motivos = [];
  let tipoDetectado = null;

  const nodes = coletarPaymentNodes(msg?.message || {});
  const explicito = nodes.find((n) => PAYMENT_KEYS.has(n.chave));
  if (explicito) {
    motivos.push(`chave-explicita:${explicito.chave}`);
    tipoDetectado = explicito.chave;
  }

  const botoes = extrairBotoes(msg?.message || {});
  if (botoes.some((b) => ["review_and_pay", "review_order", "payment_status"].includes(b))) {
    motivos.push(`botao-nativo:${botoes.join(",")}`);
    tipoDetectado = tipoDetectado || "review_and_pay";
  }

  const stub = msg?.messageStubType;
  const stubStr = String(stub ?? "");
  if (stubStr && /PAYMENT/i.test(stubStr)) {
    motivos.push(`stub:${stubStr}`);
    tipoDetectado = tipoDetectado || `stub:${stubStr}`;
  }

  // Metadados pairwise SEM payload são ambíguos: aparecem em tráfego normal.
  // Eles ficam só como pistas estruturais e NÃO tornam a mensagem um payment.
  const k = msg?.key || {};
  const vazio = envelopeVazio(msg);
  const assinaturaInvisivel = Boolean(vazio && stubStr === "2" && k.participant && k.participantAlt && k.addressingMode);

  const mci = msg?.message?.messageContextInfo;
  const pairwiseSoft = Boolean(
    vazio && (k.participantAlt || k.participantPn || k.participantLid || (isObj(mci) && (mci.deviceListMetadata || mci.messageSecret)))
  );

  const pistasEstruturais = [];
  if (assinaturaInvisivel) pistasEstruturais.push("assinatura-pairwise-stub2");
  else if (pairwiseSoft && String(k.remoteJid || "").endsWith("@g.us")) pistasEstruturais.push("envelope-pairwise-indecifravel");

  // Payment exige evidência explícita: chave, botão nativo ou stub PAYMENT.
  const ehPayment = Boolean(
    explicito ||
    botoes.some((b) => ["review_and_pay", "review_order", "payment_status"].includes(b)) ||
    /PAYMENT/i.test(stubStr)
  );

  // "Invisível" não significa necessariamente envelope vazio.
  // Alguns requestPaymentMessage pairwise chegam descriptografados no bot,
  // porém não são renderizados como uma mensagem visível no grupo.
  //
  // Sinais usados:
  // 1) envelope realmente vazio/indecifrável;
  // 2) assinatura pairwise já observada;
  // 3) requestPaymentMessage explícito em grupo, sem native-flow visível,
  //    acompanhado de metadados de endereçamento pairwise/LID.
  const requestNode = nodes.find((n) => n.chave === "requestPaymentMessage");
  const emGrupo = String(k.remoteJid || "").endsWith("@g.us");
  const temNativeFlowVisivel = botoes.some((b) =>
    ["review_and_pay", "review_order", "payment_status", "payment_method"].includes(b)
  );
  const pistasPairwise = Boolean(
    k.participantAlt ||
    k.participantPn ||
    k.participantLid ||
    k.addressingMode ||
    (isObj(mci) && (mci.deviceListMetadata || mci.messageSecret))
  );

  const requestPaymentPairwise = Boolean(
    ehPayment &&
    emGrupo &&
    requestNode &&
    !temNativeFlowVisivel &&
    pistasPairwise
  );

  if (requestPaymentPairwise && !motivos.includes("request-payment-pairwise")) {
    motivos.push("request-payment-pairwise");
  }

  const invisivel = Boolean(
    ehPayment &&
    (vazio || requestPaymentPairwise)
  );

  return {
    ehPayment,
    invisivel,
    motivos,
    pistasEstruturais,
    suspeitoEstrutural: !ehPayment && pistasEstruturais.length > 0,
    tipoDetectado,
    botoes,
    nodes,
    envelopeVazio: vazio,
    requestPaymentPairwise,
  };
}

// ── escrita em dados.pay ───────────────────────────────────────────
let _avisouErroArquivo = false;

function escreverDados(registro) {
  try {
    const linha = JSON.stringify(registro) + "\n";
    fs.appendFileSync(ARQUIVO_DADOS, linha, "utf8");
    return true;
  } catch (e) {
    if (!_avisouErroArquivo) {
      _avisouErroArquivo = true;
      logger.error(`[PAY-RAW] falha ao escrever ${ARQUIVO_DADOS}: ${e?.message || e}`);
    }
    return false;
  }
}

function appendDados(tipoRegistro, dados) {
  const registro = {
    tipoRegistro,
    gravadoEm: new Date().toISOString(),
    gravadoEmMs: Date.now(),
    ...dados,
  };
  escreverDados(registro);
  return registro;
}

// ── registry (para o !envpay) ──────────────────────────────────────
function limparRegistry() {
  const agora = Date.now();
  if (registry.size <= REGISTRY_MAX) {
    for (const [id, v] of registry) if (agora - v.ts > REGISTRY_TTL_MS) registry.delete(id);
    return;
  }
  for (const [id] of registry) {
    registry.delete(id);
    if (registry.size <= REGISTRY_MAX) break;
  }
}

function guardarNoRegistry(id, capturado) {
  if (!id) return;
  registry.set(id, { ts: Date.now(), capturado });
  limparRegistry();
}

function obterPaymentCapturado(id) {
  if (!id) return null;
  return registry.get(id)?.capturado || null;
}

/** Último payment invisível capturado no grupo (fallback do !envpay). */
function ultimoPaymentDoGrupo(groupJid) {
  let melhor = null;
  for (const [, v] of registry) {
    const c = v.capturado;
    if (!c) continue;
    if (groupJid && c.grupo !== groupJid) continue;
    if (!melhor || v.ts > melhor.__ts) melhor = Object.assign({ __ts: v.ts }, c);
  }
  return melhor;
}

function listarCapturados(groupJid, limite = 20) {
  const arr = [];
  for (const [id, v] of registry) {
    if (groupJid && v.capturado?.grupo !== groupJid) continue;
    arr.push({ id, ts: v.ts, capturado: v.capturado });
  }
  arr.sort((a, b) => b.ts - a.ts);
  return arr.slice(0, limite);
}

// ── captura principal (plugada no bot.js) ──────────────────────────
const _jaCapturado = new Map();
const CAPTURA_TTL = 10 * 60 * 1000;

function capturarPaymentRaw(msg, extra = {}) {
  try {
    if (!msg) return null;

    const det = detectarPayment(msg);
    if (!det.ehPayment) return null;

    const id = msg?.key?.id || null;
    const agora = Date.now();
    if (id) {
      const prev = _jaCapturado.get(id);
      if (prev && agora - prev <= CAPTURA_TTL) return obterPaymentCapturado(id);
      if (_jaCapturado.size > 2000) {
        for (const [k2, ts] of _jaCapturado) if (agora - ts > CAPTURA_TTL) _jaCapturado.delete(k2);
      }
      _jaCapturado.set(id, agora);
    }

    const key = msg?.key || {};
    const grupo = key.remoteJid || null;

    const capturado = {
      id,
      grupo,
      eGrupo: String(grupo || "").endsWith("@g.us"),
      fromMe: !!key.fromMe,
      autor: key.participant || key.participantPn || key.participantAlt || null,
      autorNumero: String(key.participant || key.participantPn || key.participantAlt || "")
        .split(":")[0]
        .split("@")[0] || null,
      addressingMode: key.addressingMode ?? null,
      pushName: msg?.pushName ?? null,
      messageTimestamp: msg?.messageTimestamp != null ? String(msg.messageTimestamp) : null,
      messageStubType: msg?.messageStubType != null ? String(msg.messageStubType) : null,
      messageStubParameters: safeClone(msg?.messageStubParameters ?? null),
      status: msg?.status ?? null,
      broadcast: msg?.broadcast ?? null,
      verifiedBizName: msg?.verifiedBizName ?? null,

      // detecção
      tipoDetectado: det.tipoDetectado,
      invisivel: det.invisivel,
      envelopeVazio: det.envelopeVazio,
      motivosDeteccao: det.motivos,
      botoesNativos: det.botoes,

      // conteúdo bruto
      topKeys: Object.keys(msg || {}),
      messageKeys: Object.keys(msg?.message || {}),
      key: safeClone(key),
      messageContextInfo: safeClone(msg?.message?.messageContextInfo ?? null),
      deviceListMetadata: safeClone(msg?.message?.messageContextInfo?.deviceListMetadata ?? null),
      paymentNodes: det.nodes,
      caminhos: walkPaths(msg?.message || {}),
      rawMessage: safeClone(msg?.message ?? null),
      rawEnvelope: safeClone(msg),

      ...extra,
    };

    guardarNoRegistry(id, capturado);

    appendDados("CAPTURA_PAYMENT", {
      origem: "messages.upsert(raw)",
      arquivo: ARQUIVO_DADOS,
      capturado,
    });

    logger.warn(
      `[PAY-RAW][CAPTURA] tipo=${capturado.tipoDetectado} invisivel=${capturado.invisivel} ` +
        `id=${id} grupo=${grupo} autor=${capturado.autorNumero} motivos=${JSON.stringify(det.motivos)} → dados.pay`
    );

    return capturado;
  } catch (e) {
    logger.warn(`[PAY-RAW][CAPTURA] falha=${e?.message || e}`);
    return null;
  }
}

export {
  ARQUIVO_DADOS,
  capturarPaymentRaw,
  detectarPayment,
  obterPaymentCapturado,
  ultimoPaymentDoGrupo,
  listarCapturados,
  appendDados,
  safeClone,
  walkPaths,
  coletarPaymentNodes,
  envelopeVazio,
};
