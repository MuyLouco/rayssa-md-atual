import { incDeletedMsg, incEditedMsg, logMsgEvent, getGroupConfig } from "../banco/db.js";
import { extractNumber, toJid } from "../ferramentas/utils.js";
import { logger } from "../ferramentas/logger.js";
import { getGroupMeta } from "../ajudantes/group_meta_cache.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — sistemas/msg_tracker.js                   \\
//   Detecta mensagens APAGADAS e EDITADAS.                 \\
//                                                           \\
//   v6 — edit real com cache + autor pré-resolvido:         \\
//   • Cacheia mensagens com o número do autor JÁ resolvido. \\
//   • Edits via messages.update (Baileys converte type=14   \\
//     em update) recuperam o autor do cache em vez de tentar \\
//     resolver LID na hora (que falha sem groupMeta).        \\
//   • Compara digest para detectar mudança real de conteúdo. \\
// ════════════════════════════════════════════════════════ \\





let _conn = null;
function setConn(c) { _conn = c; }

const _getGroupMeta = getGroupMeta;

// ─── Dedup ┣━━━━━━━━━━━━━━ \\
const _seen = new Map(); // key → ts
const TTL = 90_000;
const MAX = 1200;
function jaVisto(id, tipo) {
  if (!id) return false;
  const k = `${tipo}:${id}`;
  const now = Date.now();
  if (_seen.size > MAX) {
    for (const [kk, ts] of _seen) if (now - ts > TTL) _seen.delete(kk);
  }
  const v = _seen.get(k);
  if (v && now - v < TTL) return true;
  _seen.set(k, now);
  return false;
}

// ─── Cache das mensagens originais ┣━━━━━━━━━━━━━━ \\
const _msgCache = new Map(); // remoteJid:id → { key, msg, digest, ts, autor }
const CACHE_TTL = 6 * 60 * 60_000;
const CACHE_MAX = 6000;

function cacheKey(key, idOverride) {
  const remote = key?.remoteJid || "";
  const id = idOverride || key?.id || "";
  return remote && id ? `${remote}:${id}` : "";
}

function limparCache() {
  const now = Date.now();
  if (_msgCache.size <= CACHE_MAX) return;
  for (const [k, v] of _msgCache) if (now - v.ts > CACHE_TTL) _msgCache.delete(k);
  if (_msgCache.size > CACHE_MAX) {
    const sobra = [..._msgCache.entries()].sort((a, b) => a[1].ts - b[1].ts);
    for (const [k] of sobra.slice(0, _msgCache.size - CACHE_MAX)) _msgCache.delete(k);
  }
}

function unwrap(content) {
  if (!content || typeof content !== "object") return {};
  let m = content;
  for (let i = 0; i < 12; i++) {
    const next =
      m?.ephemeralMessage?.message ||
      m?.viewOnceMessage?.message ||
      m?.viewOnceMessageV2?.message ||
      m?.viewOnceMessageV2Extension?.message ||
      m?.documentWithCaptionMessage?.message ||
      m?.deviceSentMessage?.message ||
      m?.associatedChildMessage?.message ||
      m?.keepInChatMessage?.message ||
      m?.editedMessage?.message ||
      null;
    if (!next || next === m) break;
    m = next;
  }
  return m || {};
}

function stable(obj) {
  if (!obj || typeof obj !== "object") return obj;
  if (Array.isArray(obj)) return obj.map(stable);
  const out = {};
  for (const k of Object.keys(obj).sort()) {
    if (k === "messageContextInfo" || k === "contextInfo") continue;
    if (k === "url" || k === "directPath" || k === "mediaKey" || k === "fileSha256" || k === "fileEncSha256") continue;
    out[k] = stable(obj[k]);
  }
  return out;
}

function digestMsg(message) {
  try { return JSON.stringify(stable(unwrap(message || {}))); }
  catch { return ""; }
}

function isEditType(t) {
  return t === 14 || t === "14" || t === "MESSAGE_EDIT" || t === "EDIT";
}
function isRevokeType(t) {
  return t === 0 || t === 7 || t === "0" || t === "7" || t === "REVOKE" || t === "MESSAGE_REVOKE";
}

function getProto(content) {
  const u = unwrap(content || {});
  return u.protocolMessage || u.editedMessage?.message?.protocolMessage || null;
}

function eventInfo(content, key) {
  if (content?.editedMessage) {
    const rawProto = content.editedMessage?.message?.protocolMessage || null;
    if (rawProto) {
      if (isRevokeType(rawProto.type)) return { kind: "del", id: rawProto.key?.id || key?.id, protoKey: rawProto.key || null, source: `editedMessage.protocol ${rawProto.type}` };
      if (isEditType(rawProto.type) || rawProto.editedMessage) return { kind: "edit", id: rawProto.key?.id || key?.id, protoKey: rawProto.key || null, source: `editedMessage.protocol ${rawProto.type ?? "edit"}` };
    }
    return { kind: "edit", id: key?.id, protoKey: null, source: "editedMessage wrapper" };
  }

  const u = unwrap(content || {});
  const proto = u.protocolMessage || u.editedMessage?.message?.protocolMessage || null;

  if (proto) {
    if (isRevokeType(proto.type)) return { kind: "del", id: proto.key?.id || key?.id, protoKey: proto.key || null, source: `protocolMessage ${proto.type}` };
    if (isEditType(proto.type) || proto.editedMessage) return { kind: "edit", id: proto.key?.id || key?.id, protoKey: proto.key || null, source: `protocolMessage ${proto.type ?? "edit"}` };
  }

  return null;
}

async function lembrarMensagem(msg) {
  const key = msg?.key;
  const message = msg?.message;
  if (!key?.id || !key?.remoteJid || !message) return;

  // Não cacheia notificação de apagar/editar como se fosse mensagem original.
  if (eventInfo(message, key)) return;

  const k = cacheKey(key);
  if (!k) return;

  // Resolve o número do autor JÁ no cache, enquanto temos contexto completo
  // (groupMeta carregado, key original com participantPn/senderPn etc).
  // Quando a edição chegar depois via messages.update, a key vem "pelada"
  // e seria impossível resolver o LID corretamente.
  let autor = "";
  try { autor = await resolverNumeroReal(key, msg); } catch {}

  _msgCache.set(k, {
    key: { ...key },
    msg,
    digest: digestMsg(message),
    autor,
    ts: Date.now(),
  });
  limparCache();
}

function buscarCache(key, idOverride) {
  const k = cacheKey(key, idOverride);
  return k ? _msgCache.get(k) : null;
}

function atualizarCacheComUpdate(key, message) {
  if (!key?.id || !key?.remoteJid || !message) return;
  const k = cacheKey(key);
  if (!k) return;
  const old = _msgCache.get(k);
  _msgCache.set(k, {
    key: old?.key ? { ...old.key, ...key } : { ...key },
    msg: old?.msg ? { ...old.msg, message } : { key, message },
    digest: digestMsg(message),
    autor: old?.autor || "",
    ts: Date.now(),
  });
}

// ─── Resolve LID → número real ┣━━━━━━━━━━━━━━ \\
async function resolverNumeroReal(key, msg) {
  if (!key) return "";

  const candidatos = [
    key.participantPn,
    key.senderPn,
    key.participantAlt,
    key.remoteJidAlt,
    msg?.key?.participantPn,
    msg?.key?.senderPn,
    msg?.key?.participantAlt,
    msg?.participantPn,
    msg?.message?.messageContextInfo?.participantPn,
    msg?.message?.messageContextInfo?.participant,
    msg?.message?.messageContextInfo?.participantAlt,
    msg?.message?.messageContextInfo?.remoteJidAlt,
  ].filter(Boolean);

  for (const c of candidatos) {
    const s = String(c);
    if (s.includes("@s.whatsapp.net")) return extractNumber(s);
  }

  const bruto = key.participant || msg?.participant || key.remoteJid || "";
  const brutoStr = String(bruto);

  if (!brutoStr.endsWith("@lid")) return extractNumber(brutoStr);

  const groupJid = key.remoteJid;
  if (_conn && _getGroupMeta && groupJid && groupJid.endsWith("@g.us")) {
    try {
      const meta = await _getGroupMeta(_conn, groupJid);
      const lidNum = brutoStr.split("@")[0];
      const p = (meta?.participants || []).find((m) => {
        const lidField = (m.lid || "").split("@")[0];
        const idField  = String(m.id || "").endsWith("@lid") ? m.id.split("@")[0] : "";
        return lidField === lidNum || idField === lidNum;
      });
      if (p) {
        if (p.phoneNumber) return extractNumber(p.phoneNumber);
        if (p.id && p.id.includes("@s.whatsapp.net")) return extractNumber(p.id);
      }
    } catch (e) {
      logger.warn?.(`[TRACKER] falha ao resolver LID via groupMeta: ${e?.message}`);
    }
  }

  return extractNumber(brutoStr);
}

function chaveAlvo(key, msg, info) {
  const cached = buscarCache(key, info?.id);
  const protoKey = info?.protoKey || {};
  const original = cached?.key || {};
  return {
    ...key,
    ...original,
    ...protoKey,
    remoteJid: protoKey.remoteJid || original.remoteJid || key?.remoteJid,
    id: info?.id || protoKey.id || original.id || key?.id,
    participant: protoKey.participant || original.participant || key?.participant || msg?.participant,
    participantPn: protoKey.participantPn || original.participantPn || key?.participantPn,
    participantAlt: protoKey.participantAlt || original.participantAlt || key?.participantAlt,
    senderPn: protoKey.senderPn || original.senderPn || key?.senderPn,
    remoteJidAlt: protoKey.remoteJidAlt || original.remoteJidAlt || key?.remoteJidAlt,
  };
}

// ─── Recupera remoteJid quando a key chega sem ele ─────── \\
// O Baileys entrega messages.delete e alguns messages.update com a key
// contendo apenas id + participant, sem remoteJid. Sem o JID do grupo,
// nenhuma busca no cache bate e o antidelete nunca dispara.
// Esta função varre o cache pelo id e recupera o remoteJid correto.
function resolverKeySemJid(key) {
  if (key?.remoteJid) return key;
  if (!key?.id) return key;
  for (const [ck, cv] of _msgCache) {
    if (ck.endsWith(`:${key.id}`)) {
      return { ...cv.key, ...key, remoteJid: cv.key.remoteJid };
    }
  }
  return key;
}

async function registrarEvento(kind, key, msg, info) {
  const idAlvo = info?.id || key?.id;
  if (!idAlvo || jaVisto(idAlvo, kind)) return true;

  const targetKey = chaveAlvo(key, msg, { ...info, id: idAlvo });
  const cached = buscarCache(targetKey, idAlvo) || buscarCache(key, idAlvo);

  // ── Ignora eventos causados pelo próprio bot ─────────────
  // (delete: bot apagou; edit: bot editou; OU mensagem original era do bot)
  const eventoFromMe = !!(key?.fromMe || msg?.key?.fromMe || info?.protoKey?.fromMe);
  const originalDoBot = !!(cached?.key?.fromMe || cached?.msg?.key?.fromMe);
  if (eventoFromMe || originalDoBot) {
    logger.debug?.(`[TRACKER] ${kind} ignorado (fromMe=${eventoFromMe} origBot=${originalDoBot})`);
    return true;
  }

  // PRIORIDADE: autor cacheado (resolvido no upsert com groupMeta) →
  // resolverNumeroReal pelo targetKey → key crua. Sem isso, edições via
  // messages.update perdiam o autor porque a key vem só com LID.
  let autor = cached?.autor || "";
  if (!autor) {
    try {
      autor = await resolverNumeroReal(targetKey, cached?.msg || msg || { message: getProto(msg?.message || {}) });
    } catch {}
  }

  const groupJid = targetKey.remoteJid || key?.remoteJid || "";

  if (autor) {
    if (kind === "del") incDeletedMsg(autor);
    else incEditedMsg(autor);
  }
  logMsgEvent(idAlvo, kind, autor, groupJid);
  logger.info(`[TRACKER] ${kind === "del" ? "apagada" : "editada"} (${info?.source || "evento"}) — ${autor || "sem-numero"}`);

  // ── Cagueta automático (antidelete / antiedit) ──
  if (_conn && groupJid.endsWith("@g.us")) {
    const configKey = kind === "del" ? "antidelete" : "antiedit";
    const ativo = getGroupConfig(groupJid, configKey, "off") === "on";

    if (ativo && cached && cached.msg) {
      try {
        const num = autor || "desconhecido";
        const ts  = cached.ts ? new Date(cached.ts).toLocaleString("pt-BR") : "desconhecido";

        if (kind === "del") {
          // ── Anti-delete: UMA mensagem só ─────────────────
          const inner = unwrap(cached.msg?.message || {});
          const textoOriginal =
            inner?.extendedTextMessage?.text ||
            inner?.conversation ||
            inner?.imageMessage?.caption ||
            inner?.videoMessage?.caption ||
            inner?.documentMessage?.caption ||
            null;

          const linhas = [
            `🗑️ *ANTI-DELETE* 🗑️`,
            ``,
            `👤 *Usuário:* @${num}`,
            `🕒 *Enviada em:* ${ts}`,
          ];

          if (textoOriginal) {
            linhas.push(``, `💬 *Mensagem:*`, textoOriginal.slice(0, 800));
          } else {
            linhas.push(``, `_(mídia original citada abaixo)_`);
          }

          await _conn.sendMessage(groupJid, {
            text: linhas.join("\n"),
            mentions: autor ? [toJid(num)] : [],
          }, { quoted: cached.msg });

        } else {
          // ── Anti-edit: UMA mensagem só com antes/depois ──
          const inner = unwrap(cached.msg?.message || {});
          const textoAntes =
            inner?.extendedTextMessage?.text ||
            inner?.conversation ||
            inner?.imageMessage?.caption ||
            inner?.videoMessage?.caption ||
            inner?.documentMessage?.caption ||
            null;

          // texto novo: vem de msg passado pelo update/upsert
          let textoDepois = null;
          try {
            const novoConteudo =
              msg?.message?.editedMessage?.message?.protocolMessage?.editedMessage ||
              msg?.message?.editedMessage?.message ||
              msg?.message ||
              null;
            const innerNovo = unwrap(novoConteudo || {});
            textoDepois =
              innerNovo?.extendedTextMessage?.text ||
              innerNovo?.conversation ||
              innerNovo?.imageMessage?.caption ||
              innerNovo?.videoMessage?.caption ||
              innerNovo?.documentMessage?.caption ||
              null;
          } catch {}

          const linhas = [
            `✏️ *ANTI-EDIT* ✏️`,
            ``,
            `👤 *Usuário:* @${num}`,
            `🕒 *Enviada em:* ${ts}`,
          ];
          if (textoAntes)  linhas.push(``, `📝 *Antes:*`,  textoAntes.slice(0, 500));
          if (textoDepois) linhas.push(``, `✏️ *Depois:*`, textoDepois.slice(0, 500));
          if (!textoAntes && !textoDepois) linhas.push(``, `_(mídia ou sem texto)_`);

          await _conn.sendMessage(groupJid, {
            text: linhas.join("\n"),
            mentions: autor ? [toJid(num)] : [],
          }, { quoted: cached.msg });
        }

      } catch (e) {
        logger.error(`[TRACKER] erro ao caguetar ${kind}: ${e.message}`);
      }
    }
  }

  return true;
}

// ─── Inspeciona msg do upsert ┣━━━━━━━━━━━━━━ \\
async function trackEvento(msg, conn) {
  if (conn) _conn = conn;
  const m = msg?.message;
  const key = msg?.key;
  if (!m || !key) return false;

  const info = eventInfo(m, key);
  if (info) {
    await registrarEvento(info.kind, key, msg, info);
    return info.kind === "del"; // apagar para o pipeline; edit não bloqueia comando
  }

  await lembrarMensagem(msg);
  return false;
}

// ─── messages.delete: keys[] ou {jid,all:true} ┣━━━━━━━━━━━━━━ \\
async function trackMsgDelete(payload) {
  if (!payload) return;

  const keys = Array.isArray(payload.keys) ? payload.keys : Array.isArray(payload) ? payload : [];
  if (keys.length) {
    for (const key of keys) {
      if (!key?.id) continue;
      // Recupera remoteJid do cache caso a key chegue sem ele
      const keyResolvida = resolverKeySemJid(key);
      await registrarEvento("del", keyResolvida, null, { kind: "del", id: keyResolvida.id, protoKey: keyResolvida, source: "messages.delete" });
    }
    return;
  }

  if (payload.jid && payload.all) return;
}


function _statusDiagJson(value,max=18000){
  try{
    const s=JSON.stringify(value,(_k,v)=>{
      if(Buffer.isBuffer?.(v))return `«Buffer ${v.length}B»`;
      if(v&&typeof v==="object"&&v.type==="Buffer"&&Array.isArray(v.data))return `«Buffer ${v.data.length}B»`;
      if(typeof v==="bigint")return String(v);
      return v;
    },2);
    if(!s)return String(value);
    return s.length>max?s.slice(0,max)+`\n… «cortado: ${s.length-max} chars»`:s;
  }catch(e){return `[falha serialização: ${e?.message||e}]`;}
}
function _isPrivateJid(jid){
  const s=String(jid||"");
  return !!s && !s.endsWith("@g.us") && !s.endsWith("@newsletter") && s!=="status@broadcast" && !s.endsWith("@broadcast");
}
function _looksPaymentUpdate(update){
  try{
    const raw=JSON.stringify(update||{});
    return /payment|order|review_and_pay|invoice|transaction|paid|status/i.test(raw);
  }catch{return false;}
}
function _logPaymentStatusUpdate(u){
  try{
    const key=u?.key||{};
    const jid=key.remoteJid||"";
    if(!_isPrivateJid(jid))return;
    const update=u?.update||{};
    if(!_looksPaymentUpdate(update))return;
    logger.info(
      `\n╭──── 💳 PAYMENT STATUS DIAGNÓSTICO ────╮\n`+
      `│ jid: ${jid}\n`+
      `│ id: ${key.id||"?"}\n`+
      `│ fromMe: ${!!key.fromMe}\n`+
      `│ updateKeys: ${JSON.stringify(Object.keys(update))}\n`+
      `├──────────── RAW UPDATE ────────────\n`+
      `${_statusDiagJson(update,30000)}\n`+
      `╰────────────────────────────────────╯`
    );
  }catch(e){logger.warn(`[PAYMENT-STATUS-DIAG] falha=${e?.message||e}`);}
}


// ─── messages.update: edit/revoke por update.message ou stub ── \\
async function trackMsgUpdate(updates) {
  if (!Array.isArray(updates)) return;
  for (const u of updates) {
    try {
      const key = u?.key;
      const update = u?.update || {};
      _logPaymentStatusUpdate(u);
      if (!key?.id) continue;

      if (update.messageStubType === 68 || update.messageStubType === "REVOKE") {
        const keyR = resolverKeySemJid(key);
        await registrarEvento("del", keyR, { message: update.message }, { kind: "del", id: keyR.id, protoKey: keyR, source: "update.stub REVOKE" });
        continue;
      }

      const mm = update.message;
      if (!mm) continue;

      const info = eventInfo(mm, key);
      if (info) {
        await registrarEvento(info.kind, key, { message: mm }, { ...info, source: `update.${info.source}` });
        continue;
      }

      // Fallback real por cache: alguns forks entregam só o conteúdo novo
      // em update.message, usando key.id da mensagem original.
      // Sem cache, não arrisca contar update comum como edição.
      const cached = buscarCache(key, key.id);
      const novoDigest = digestMsg(mm);
      const mudouConteudo = !!cached && cached.digest !== novoDigest;
      if (mudouConteudo) {
        await registrarEvento("edit", key, { message: mm }, { kind: "edit", id: key.id, protoKey: key, source: cached ? "update.message cache" : "update.message" });
        atualizarCacheComUpdate(key, mm);
      }
    } catch (e) {
      logger.error(`[TRACKER] erro em update item: ${e?.message}`);
    }
  }
}

// ─── Wire ┣━━━━━━━━━━━━━━ \\
function wireMsgTrackerEvents(ev, conn) {
  if (conn) _conn = conn;

  ev.on("messages.upsert", (upsert) => {
    Promise.resolve((async () => {
      for (const msg of upsert?.messages || []) await trackEvento(msg, conn);
    })()).catch((e) => logger.error(`[TRACKER] erro em messages.upsert: ${e?.message}`));
  });

  ev.on("messages.delete", (data) => {
    Promise.resolve(trackMsgDelete(data)).catch((e) =>
      logger.error(`[TRACKER] erro em messages.delete: ${e?.message}`)
    );
  });

  ev.on("messages.update", (updates) => {
    Promise.resolve(trackMsgUpdate(updates)).catch((e) =>
      logger.error(`[TRACKER] erro em messages.update: ${e?.message}`)
    );
  });
}

export { setConn, trackEvento, trackMsgDelete, trackMsgUpdate, wireMsgTrackerEvents, buscarCache, unwrap };
