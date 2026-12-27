import { createRequire } from "node:module";
import * as __baileysNs from "@systemzero/baileys";

const __require = createRequire(import.meta.url);

const candidates = [
  __baileysNs,
  __baileysNs.default,
  __baileysNs.default?.default,
].filter(Boolean);

function pick(name) {
  for (const mod of candidates) {
    if (mod && mod[name] !== undefined) return mod[name];
  }
  return undefined;
}

function fallbackGetContentType(message = {}) {
  const ignore = new Set(["senderKeyDistributionMessage", "messageContextInfo"]);
  return Object.keys(message || {}).find((key) => !ignore.has(key)) || Object.keys(message || {})[0];
}

function fallbackUnwrapMessageContent(message = {}) {
  let content = message || {};
  for (let i = 0; i < 10; i++) {
    const next =
      content?.ephemeralMessage?.message ||
      content?.viewOnceMessage?.message ||
      content?.viewOnceMessageV2?.message ||
      content?.viewOnceMessageV2Extension?.message ||
      content?.documentWithCaptionMessage?.message ||
      content?.deviceSentMessage?.message ||
      content?.associatedChildMessage?.message ||
      content?.keepInChatMessage?.message ||
      content?.groupStatusMessage?.message ||
      content?.groupStatusMessageV2?.message ||
      content?.editedMessage?.message?.protocolMessage?.editedMessage ||
      content?.editedMessage?.message ||
      content?.protocolMessage?.editedMessage ||
      null;
    if (!next || next === content) break;
    content = next;
  }
  return content;
}

function mediaFromMessage(message = {}) {
  const content = fallbackUnwrapMessageContent(message?.message || message || {});
  if (content.imageMessage) return { media: content.imageMessage, type: "image" };
  if (content.videoMessage) return { media: content.videoMessage, type: "video" };
  if (content.ptvMessage) return { media: content.ptvMessage, type: "video" };
  if (content.audioMessage) return { media: content.audioMessage, type: "audio" };
  if (content.pttMessage) return { media: content.pttMessage, type: "audio" };
  if (content.stickerMessage) return { media: content.stickerMessage, type: "sticker" };
  if (content.documentMessage) return { media: content.documentMessage, type: "document" };
  return null;
}

export const baileys = new Proxy({}, { get: (_, prop) => pick(prop) });

// ── Núcleo ─────────────────────────────────────────────────────────────
export const useMultiFileAuthState        = pick("useMultiFileAuthState");
export const fetchLatestBaileysVersion    = pick("fetchLatestBaileysVersion");
export const fetchLatestWaWebVersion      = pick("fetchLatestWaWebVersion");
export const getBestWaVersion             = pick("getBestWaVersion") || fetchLatestBaileysVersion;
export const makeCacheableSignalKeyStore  = pick("makeCacheableSignalKeyStore");
export const DisconnectReason             = pick("DisconnectReason") || {};
export const Browsers                     = pick("Browsers") || { ubuntu: (name = "Chrome") => ["Ubuntu", name, "120.0.0"] };
export const delay                        = pick("delay") || ((ms) => new Promise((r) => setTimeout(r, ms)));
export const proto                        = pick("proto");

// ── Geração de mensagens ───────────────────────────────────────────────
export const generateForwardMessageContent = pick("generateForwardMessageContent");
export const generateWAMessageFromContent  = pick("generateWAMessageFromContent");
export const generateWAMessage             = pick("generateWAMessage");
export const generateMessageIDV2           = pick("generateMessageIDV2") || (() => `${Date.now()}.${Math.random().toString(36).slice(2)}`);
export const prepareWAMessageMedia         = pick("prepareWAMessageMedia");

// ── Helpers de conteúdo / JID ──────────────────────────────────────────
export const getContentType        = pick("getContentType") || fallbackGetContentType;
export const unwrapMessageContent  = pick("unwrapMessageContent") || fallbackUnwrapMessageContent;
export const jidNormalizedUser     = pick("jidNormalizedUser");
export const normalizeJid          = pick("normalizeJid") || jidNormalizedUser;
export const isJidGroup            = pick("isJidGroup");
export const isJidNewsletter       = pick("isJidNewsletter");
export const isJidBroadcast        = pick("isJidBroadcast");
export const isJidUser             = pick("isJidUser");
export const isLidUser             = pick("isLidUser");
export const isPnUser              = pick("isPnUser");
export const areJidsSameUser       = pick("areJidsSameUser");

// ── v1.0.7 — Novidades ─────────────────────────────────────────────────
export const bindPaymentGuard          = pick("bindPaymentGuard");
export const badMacHandler             = pick("badMacHandler");
export const resolveLidPhoneFromGroup  = pick("resolveLidPhoneFromGroup");
export const sharedLidPhoneCache       = pick("sharedLidPhoneCache");
export const resolveUsername           = pick("resolveUsername");
export const isUsername                = pick("isUsername");
export const createMessageScheduler    = pick("createMessageScheduler");
export const getName                   = pick("getName");
export const getDevice                 = pick("getDevice");

// Enquetes (util aninhado no fork)
let __getAggregateVotesInPollMessage = pick("getAggregateVotesInPollMessage");
if (typeof __getAggregateVotesInPollMessage !== "function") {
  try {
    const { createRequire } = await import("node:module");
    const req = createRequire(import.meta.url);
    __getAggregateVotesInPollMessage = req("@systemzero/baileys/lib/Utils/messages.js")?.getAggregateVotesInPollMessage;
  } catch { /* opcional */ }
}
export const getAggregateVotesInPollMessage = __getAggregateVotesInPollMessage;

// MessageBuilder (Button, ButtonV2, Carousel, AIRich)
let __MB = null;
export function loadMB() {
  if (__MB) return __MB;
  try {
    __MB = __require("@systemzero/baileys/lib/MB.cjs") || null;
  } catch (e) {
    __MB = null;
    console.warn(`[MB] Falha ao carregar MB.cjs: ${e?.message || e}`);
  }
  return __MB;
}

// ── Downloads ──────────────────────────────────────────────────────────
export async function downloadContentFromMessage(message, type, opts) {
  const fn = pick("downloadContentFromMessage");
  if (typeof fn !== "function") throw new Error("downloadContentFromMessage indisponível no Baileys carregado");
  return fn(message, type, opts);
}

export async function downloadMediaMessage(message, type = "buffer", options = {}, ctx = {}) {
  const fn = pick("downloadMediaMessage");
  if (typeof fn === "function") return fn(message, type, options, ctx);

  const found = mediaFromMessage(message);
  if (!found) throw new Error("Nenhuma mídia encontrada para baixar");
  const stream = await downloadContentFromMessage(found.media, found.type, options);
  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  return Buffer.concat(chunks);
}

const makeWASocket = [
  __baileysNs.default,
  __baileysNs.default?.default,
  __baileysNs.makeWASocket,
  __baileysNs.default?.makeWASocket,
].find((fn) => typeof fn === "function");

export default makeWASocket;
