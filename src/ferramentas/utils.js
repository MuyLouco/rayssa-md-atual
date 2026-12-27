import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
import { getContentType as baileysGetContentType } from "../lib/baileys.js";

// ════════════════════════════════════════════════════════ \\
//         RAYSSA MD v3.5 — ferramentas/utils.js         \\
//   Compatível com Baileys 7.x — LID, :device, phoneNumber\\
// ════════════════════════════════════════════════════════ \\

// Carrega Baileys de forma lazy (o módulo é ESM, mas getContentType é
// uma função síncrona exposta no CJS via interop). Como o connection.js
// já carrega Baileys com import dinâmico antes de qualquer mensagem chegar,
// aqui usamos um require() defensivo que cobre as duas formas.
let _baileys = null;
function _loadBaileys() {
  if (_baileys) return _baileys;
  _baileys = { getContentType: baileysGetContentType };
  return _baileys;
}

const SNET    = "@s.whatsapp.net";
const LID_NET = "@lid";

function unwrapMessageContent(message = {}) {
  if (!message || typeof message !== "object") return {};

  let content = message;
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

// ─── EXTRAIR NÚMERO PURO (sem @, sem :device) ┣━━━━━━━━━━━━━━ \\
function extractNumber(jid) {
  if (!jid) return "";
  return String(jid).split("@")[0].split(":")[0].replace(/\s+/g, "");
}

// ─── NORMALIZAR JID → @s.whatsapp.net ┣━━━━━━━━━━━━━━ \\
function normalizeJid(jid) {
  if (!jid) return "";
  if (jid.includes("@lid"))           return jid; // mantém LID como está
  const num = extractNumber(jid);
  return num ? `${num}${SNET}` : jid;
}

// ─── ALIAS para compatibilidade interna ┣━━━━━━━━━━━━━━ \\
const normalizeNumber = extractNumber;

// ─── EXTRAIR VÁRIOS NÚMEROS DE UM TEXTO ┣━━━━━━━━━━━━━━ \\
// Aceita: "556199999999 554866666666" (separados por espaço)
//         "+55 61 9198-8502" (um número com espaços, iniciando com +)
//         "+55 61 9198-8502, +55 48 99999-9999" (vários com +, separados por vírgula)
function extrairNumeros(texto) {
  if (!texto) return [];
  const partes = String(texto).split(",").flatMap((seg) => {
    seg = seg.trim();
    if (!seg) return [];
    if (seg.includes("+")) return seg.split("+").map((s) => s.trim()).filter(Boolean);
    return seg.split(/\s+/);
  });
  const nums = partes
    .map((p) => p.replace(/\D/g, ""))
    .filter((n) => n.length >= 8 && n.length <= 15);
  return [...new Set(nums)];
}

// ─── NÚMERO → JID completo ┣━━━━━━━━━━━━━━ \\
function toJid(n) {
  if (!n) return "";
  const s = String(n);
  if (s.endsWith("@g.us")) return s;
  if (s.endsWith(SNET))   return s;
  return `${extractNumber(s)}${SNET}`;
}

// ─── EXTRAIR PARTICIPANTE REAL (Baileys 7.x) ┣━━━━━━━━━━━━━━ \\
// Retorna JID completo limpo (@s.whatsapp.net ou @lid)
function getParticipantId(p) {
  if (!p) return "";
  if (typeof p === "string") {
    // Já tem @: normalizar :device
    if (p.includes("@")) return normalizeJid(p);
    return `${p}${SNET}`;
  }
  if (typeof p === "object") {
    // Prioridade: @s.whatsapp.net (número real) > @lid (modo LID do WA)
    // Prefere phoneNumber quando id é @lid — menções precisam de @s.whatsapp.net
    if (p.id?.includes("@s.whatsapp.net"))          return normalizeJid(p.id);
    if (p.phoneNumber?.includes("@s.whatsapp.net")) return normalizeJid(p.phoneNumber);
    if (p.id?.includes("@") && !p.id.includes("@lid")) return normalizeJid(p.id);
    if (p.phoneNumber?.includes("@"))               return normalizeJid(p.phoneNumber);
    if (p.id && !p.id.includes("@lid"))             return `${p.id}${SNET}`;
    if (p.phoneNumber)                               return `${p.phoneNumber}${SNET}`;
    if (p.id)                                        return `${extractNumber(p.id)}${SNET}`;
    if (p.lid) {
      const lidClean = String(p.lid).replace(/\s+/g,"");
      return `${lidClean}${LID_NET}`;
    }
  }
  return String(p);
}

// ─── NÚMERO REAL DO REMETENTE ┣━━━━━━━━━━━━━━ \\
// Em grupos: key.participant (pode vir com :device → limpar)
// Em privado: key.remoteJid
function getAuthorNumber(msg) {
  const raw =
    msg.key?.participant ||
    msg.participant       ||
    msg.key?.remoteJid    || "";
  return extractNumber(raw);
}

// ─── JID COMPLETO DO REMETENTE ┣━━━━━━━━━━━━━━ \\
function getAuthorJid(msg) {
  const raw =
    msg.key?.participant ||
    msg.participant       ||
    msg.key?.remoteJid    || "";
  return normalizeJid(raw);
}

// ─── É GRUPO ┣━━━━━━━━━━━━━━ \\
function isGroup(msg) {
  return (msg.key?.remoteJid || "").endsWith("@g.us");
}

// ─── NÚMERO DO BOT ┣━━━━━━━━━━━━━━ \\
// conn.user.id pode ser "551199...@s.whatsapp.net:0"
function getBotNumber(conn) {
  return extractNumber(conn?.user?.id || "");
}
function getBotJid(conn) {
  return `${getBotNumber(conn)}${SNET}`;
}
function getBotLid(conn) {
  const lid = conn?.user?.lid;
  if (!lid) return null;
  return `${extractNumber(lid)}${LID_NET}`;
}

// ─── TIPO CRU DA MENSAGEM (estilo TAU) ┣━━━━━━━━━━━━━━ \\
// Equivale a `baileys.getContentType(info.message)` — devolve a chave
// crua do Baileys (imageMessage, videoMessage, viewOnceMessageV2,
// extendedTextMessage, pollCreationMessageV3, ...). Se Baileys não
// estiver disponível, faz fallback puro JS pegando a primeira chave
// significativa do objeto message.
const _IGNORE_KEYS = new Set([
  "senderKeyDistributionMessage", "messageContextInfo",
]);
function getRawType(msg) {
  const message = msg?.message || msg || {};
  const baileys = _loadBaileys();
  const fn = baileys.getContentType || baileys.default?.getContentType;
  if (typeof fn === "function") {
    try {
      const t = fn(message);
      if (t) return t;
    } catch { /* fallback abaixo */ }
  }
  // Fallback puro JS — primeira chave que NÃO seja ruído
  for (const k of Object.keys(message)) {
    if (!_IGNORE_KEYS.has(k)) return k;
  }
  return Object.keys(message)[0] || "outro";
}

// ─── EXTRAIR TEXTO ┣━━━━━━━━━━━━━━ \\
// Cobre todos os tipos de mensagem do Baileys 7.x
function extractText(msg) {
  const m = msg.message || {};

  // editedMessage
  if (m.editedMessage) {
    const edited = m.editedMessage?.message?.protocolMessage?.editedMessage;
    if (edited) {
      return (
        edited.conversation             ||
        edited.extendedTextMessage?.text ||
        edited.imageMessage?.caption    ||
        edited.videoMessage?.caption    ||
        edited.documentMessage?.caption ||
        ""
      );
    }
  }

  // interactiveResponseMessage (botões nativeFlow / quick_reply / single_select)
  if (m.interactiveResponseMessage) {
    const ir = m.interactiveResponseMessage;

    // 1) nativeFlowResponseMessage.paramsJson — principal para quick_reply e single_select
    //    quick_reply  → { "id": "..." }
    //    single_select dentro do nativeFlow → { "id": "..." } ou { "selectedRowId": "..." }
    //    ou nested: { "single_select_reply": { "selectedRowId": "..." } }
    try {
      const params = ir?.nativeFlowResponseMessage?.paramsJson;
      if (params && params !== "{}") {
        const j = JSON.parse(params);
        const id =
          j?.id                                             ||
          j?.selected_id                                    ||
          j?.selectedId                                     ||
          j?.selectedRowId                                  ||
          j?.button_id                                      ||
          j?.buttonId                                       ||
          j?.payload                                        ||
          j?.single_select_reply?.selectedRowId             ||
          j?.singleSelectReply?.selectedRowId               ||
          j?.list_reply?.id                                 ||
          j?.listReply?.id                                  ||
          j?.button_reply?.id                               ||
          j?.buttonReply?.id                                ||
          "";
        if (id) return String(id);
        // Se tem display_text mas não id, pode ser cta_url/cta_copy — pula pro fallback
      }
    } catch { /* JSON inválido — segue */ }

    // 2) campos diretos no proto do interactiveResponseMessage
    //    (@systemzero/baileys às vezes expõe selectedId / selectedButtonId aqui)
    const directId =
      ir?.nativeFlowResponseMessage?.selectedId  ||
      ir?.nativeFlowResponseMessage?.selectedRowId ||
      ir?.selectedId                             ||
      ir?.selectedButtonId                       ||
      ir?.buttonId                               ||
      ir?.selectedRowId                          ||
      "";
    if (directId) return String(directId);

    // 3) listResponseMessage aninhado dentro do interactiveResponseMessage
    //    (alguns builds do Baileys encapsulam assim)
    const nestedListId =
      ir?.listResponseMessage?.singleSelectReply?.selectedRowId ||
      ir?.listResponseMessage?.title ||
      "";
    if (nestedListId) return String(nestedListId);

    // 4) display_text como penúltimo recurso (ex: cta_copy, cta_call)
    try {
      const params = ir?.nativeFlowResponseMessage?.paramsJson;
      if (params) {
        const j = JSON.parse(params);
        if (j?.display_text) return String(j.display_text);
      }
    } catch { /* ignora */ }

    // 5) fallback: corpo textual da resposta interativa
    const bodyText = ir?.body?.text;
    if (bodyText) return bodyText;
  }


  // viewOnceMessageV2
  if (m.viewOnceMessageV2) {
    const vm2 = m.viewOnceMessageV2.message;
    return vm2?.imageMessage?.caption || vm2?.videoMessage?.caption || "";
  }

  const src = unwrapMessageContent(m);

  return (
    src.conversation                                          ||
    src.extendedTextMessage?.text                             ||
    src.imageMessage?.caption                                 ||
    src.videoMessage?.caption                                 ||
    src.documentMessage?.caption                              ||
    src.buttonsResponseMessage?.selectedButtonId              ||
    src.listResponseMessage?.singleSelectReply?.selectedRowId ||
    src.templateButtonReplyMessage?.selectedId                ||
    src.groupInviteMessage?.caption                           ||
    ""
  );
}

// ─── CONTEXT INFO (funciona para qualquer tipo de msg) ── \\
function getContextInfo(msg) {
  const m = msg?.message || msg || {};
  const src = unwrapMessageContent(m);
  if (src?.contextInfo) return src.contextInfo;
  
  // Varredura profunda por qualquer chave que contenha contextInfo
  for (const k of Object.keys(src)) {
    if (src[k]?.contextInfo) return src[k].contextInfo;
  }

  // Fallback para o objeto original caso o unwrap tenha sido agressivo demais
  const m2 = msg?.message || {};
  for (const k of Object.keys(m2)) {
    if (m2[k]?.contextInfo) return m2[k].contextInfo;
  }

  return null;
}

function getQuotedParticipant(msg) {
  const ctx = getContextInfo(msg);
  return ctx?.participant || ctx?.remoteJid || null;
}

function getQuotedId(msg) {
  return getContextInfo(msg)?.stanzaId || null;
}

function getQuotedMsg(msg) {
  return getContextInfo(msg)?.quotedMessage || null;
}

// ─── ADMINS DO GRUPO ┣━━━━━━━━━━━━━━ \\
// Compatível com LID: compara pelo número extraído
function getGroupAdmins(participants = []) {
  return participants
    .filter(p => p.admin === "admin" || p.admin === "superadmin")
    .map(p => getParticipantId(p));
}

// ─── BOT É ADMIN? ┣━━━━━━━━━━━━━━ \\
// Verifica por número, JID e LID (Baileys 7.x)
function isBotGroupAdmin(groupMeta, conn) {
  if (!groupMeta?.participants) return false;
  const botNum = getBotNumber(conn);
  const botLid = conn?.user?.lid ? extractNumber(conn.user.lid) : null;
  return groupMeta.participants.some(p => {
    if (p.admin !== "admin" && p.admin !== "superadmin") return false;
    const pNum = extractNumber(getParticipantId(p));
    return pNum === botNum || (botLid && pNum === botLid);
  });
}

// ─── USUÁRIO É ADMIN? ┣━━━━━━━━━━━━━━ \\
// FIX LID: compara pelo id, pelo phoneNumber e pelo lid do participante
function isGroupAdmin(groupMeta, senderJid) {
  if (!groupMeta?.participants) return false;
  const sNum = extractNumber(senderJid);
  if (!sNum) return false;
  return groupMeta.participants.some(p => {
    if (p.admin !== "admin" && p.admin !== "superadmin") return false;
    // Compara pelo id principal
    if (extractNumber(p.id || "") === sNum) return true;
    // Compara pelo phoneNumber (número real mesmo em modo LID)
    if (p.phoneNumber && extractNumber(p.phoneNumber) === sNum) return true;
    // Compara pelo lid numérico (fallback)
    if (p.lid && extractNumber(p.lid) === sNum) return true;
    return false;
  });
}

// ─── COMPARAR JIDS ┣━━━━━━━━━━━━━━ \\
function areJidsEqual(jid1, jid2) {
  return extractNumber(jid1) === extractNumber(jid2);
}

// ─── CITAR ┣━━━━━━━━━━━━━━ \\
function quoteOpt(msg) { return { quoted: msg }; }
function mention(n)    { return `@${extractNumber(n)}`; }

// ─── FORMATAÇÃO ┣━━━━━━━━━━━━━━ \\
function formatDate(ts) {
  return new Date(ts).toLocaleDateString("pt-BR", { day:"2-digit", month:"2-digit", year:"numeric" });
}
function formatDateTime(ts) {
  return new Date(ts).toLocaleString("pt-BR", { day:"2-digit", month:"2-digit", year:"numeric", hour:"2-digit", minute:"2-digit" });
}
function formatUptime(ms) {
  const s=Math.floor(ms/1000), m=Math.floor(s/60), h=Math.floor(m/60), d=Math.floor(h/24);
  if(d) return `${d}d ${h%24}h ${m%60}m`;
  if(h) return `${h}h ${m%60}m ${s%60}s`;
  if(m) return `${m}m ${s%60}s`;
  return `${s}s`;
}
function convertBytes(b) {
  if(!b) return "0 B";
  const sz=["B","KB","MB","GB"]; const i=Math.floor(Math.log(b)/Math.log(1024));
  return `${(b/Math.pow(1024,i)).toFixed(1)} ${sz[i]}`;
}

// ─── HELPERS ┣━━━━━━━━━━━━━━ \\
function getMimeType(msg) {
  const m = unwrapMessageContent(msg.message || {});
  return m.imageMessage?.mimetype||m.videoMessage?.mimetype||m.audioMessage?.mimetype||m.documentMessage?.mimetype||m.stickerMessage?.mimetype||null;
}
function getMediaType(msg) {
  const m = unwrapMessageContent(msg.message || {});
  if(m.imageMessage)    return "image";
  if(m.videoMessage || m.ptvMessage) return "video";
  if(m.audioMessage)    return "audio";
  if(m.documentMessage) return "document";
  if(m.stickerMessage)  return "sticker";
  return null;
}
const sleep      = ms => new Promise(r => setTimeout(r, ms));
function randomId(ext="") { return `rayssa_${Math.random().toString(36).slice(2)}${ext}`; }
function capitalize(s)    { return String(s).charAt(0).toUpperCase()+String(s).slice(1).toLowerCase(); }
function isValidNumber(n) { const c=extractNumber(String(n)).replace(/\D/g,""); return c.length>=8&&c.length<=15; }

export { SNET, LID_NET, unwrapMessageContent, extractNumber, normalizeJid, normalizeNumber, toJid, extrairNumeros, getParticipantId, getAuthorNumber, getAuthorJid, getBotNumber, getBotJid, getBotLid, isGroup, extractText, getRawType, getContextInfo, getQuotedParticipant, getQuotedId, getQuotedMsg, getGroupAdmins, isBotGroupAdmin, isGroupAdmin, areJidsEqual, quoteOpt, mention, formatDate, formatDateTime, formatUptime, convertBytes, getMimeType, getMediaType, sleep, randomId, capitalize, isValidNumber };
