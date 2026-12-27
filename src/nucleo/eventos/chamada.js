import { getAnticall } from "../../banco/db.js";
import { logger } from "../../ferramentas/logger.js";
import fs from "node:fs";
import path from "node:path";
import { handleCallMusicEvent, isManagedCall } from "../../sistemas/call_music.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — nucleo/eventos/chamada.js               \\
//   Anti-call: rejeita chamadas e bloqueia o contato.     \\
// ════════════════════════════════════════════════════════ \\




const S_WHATSAPP_NET = "s.whatsapp.net";
const BLOCK_ACTION = "block";

const CALL_LOG_DIR = path.resolve(process.cwd(), "dados", "logs");
const CALL_LOG_FILE = path.join(CALL_LOG_DIR, "calls_raw.log");

function serializarCall(value) {
  try {
    return JSON.stringify(value, (_k, v) => {
      if (typeof v === "bigint") return String(v);
      if (Buffer.isBuffer?.(v)) return `<Buffer ${v.length} bytes>`;
      if (v && typeof v === "object" && v.type === "Buffer" && Array.isArray(v.data)) {
        return `<Buffer ${v.data.length} bytes>`;
      }
      return v;
    }, 2);
  } catch (e) {
    return `[falha ao serializar: ${e?.message || e}]`;
  }
}

function resumirCall(call) {
  const attrs = call?.attrs || {};
  const content = Array.isArray(call?.content) ? call.content : [];
  return {
    tag: call?.tag || null,
    id: call?.id || attrs.id || attrs["call-id"] || null,
    from: call?.from || attrs.from || attrs.creator || null,
    status: call?.status || attrs.status || null,
    attrs,
    contentTags: content.map(x => x?.tag).filter(Boolean),
  };
}

function logCallRaw(origem, payload) {
  const stamp = new Date().toISOString();
  const lista = Array.isArray(payload) ? payload : [payload];

  for (const call of lista) {
    const resumo = resumirCall(call);
    logger.warn(
      `[CALL-RAW] origem=${origem} tag=${resumo.tag || "?"} ` +
      `id=${resumo.id || "?"} from=${resumo.from || "?"} ` +
      `status=${resumo.status || "?"} content=${resumo.contentTags.join(",") || "-"}`
    );

    try {
      fs.mkdirSync(CALL_LOG_DIR, { recursive: true });
      fs.appendFileSync(
        CALL_LOG_FILE,
        `\n===== ${stamp} | ${origem} =====\n${serializarCall(call)}\n`,
        "utf8",
      );
    } catch (e) {
      logger.error(`[CALL-RAW] falha ao gravar log: ${e?.message || e}`);
    }
  }
}


function normalizarJid(jid) {
  if (!jid || typeof jid !== "string") return null;
  if (jid.endsWith("@g.us") || jid === "status@broadcast") return null;

  const [user, server] = jid.split("@");
  if (!user || !server) return null;

  return `${user.split(":")[0]}@${server}`;
}

function isLid(jid) {
  return /@(lid|hosted\.lid)$/i.test(jid || "");
}

function isPn(jid) {
  return /@(s\.whatsapp\.net|c\.us|hosted)$/i.test(jid || "");
}

async function getPnPorLid(conn, lid) {
  try {
    const pn = await conn?.signalRepository?.lidMapping?.getPNForLID?.(lid);
    return normalizarJid(pn);
  } catch (_) {
    return null;
  }
}

async function getLidPorPn(conn, pn) {
  try {
    const lid = await conn?.signalRepository?.lidMapping?.getLIDForPN?.(pn);
    return normalizarJid(lid);
  } catch (_) {
    return null;
  }
}

async function queryBlocklist(conn, jid, pnJid) {
  if (!conn?.query) return false;

  const attrs = { action: BLOCK_ACTION, jid };
  if (pnJid) attrs.pn_jid = pnJid;

  await conn.query({
    tag: "iq",
    attrs: {
      xmlns: "blocklist",
      to: S_WHATSAPP_NET,
      type: "set",
    },
    content: [
      {
        tag: "item",
        attrs,
      },
    ],
  });

  return true;
}

async function bloquearContato(conn, jidOriginal) {
  const jid = normalizarJid(jidOriginal);
  if (!jid) return false;

  const tentativas = [];

  if (isLid(jid)) {
    const pn = await getPnPorLid(conn, jid);
    if (pn) tentativas.push({ tipo: "query lid+pn", jid, pnJid: pn, query: true });
    if (pn) tentativas.push({ tipo: "update pn", jid: pn, update: true });
    tentativas.push({ tipo: "update lid", jid, update: true });
  } else if (isPn(jid)) {
    const pn = jid.endsWith("@c.us") ? jid.replace("@c.us", "@s.whatsapp.net") : jid;
    const lid = await getLidPorPn(conn, pn);
    if (lid) tentativas.push({ tipo: "query lid+pn", jid: lid, pnJid: pn, query: true });
    tentativas.push({ tipo: "update pn", jid: pn, update: true });
  } else {
    tentativas.push({ tipo: "update raw", jid, update: true });
  }

  let ultimoErro = null;

  for (const t of tentativas) {
    try {
      if (t.query) await queryBlocklist(conn, t.jid, t.pnJid);
      else if (t.update) await conn.updateBlockStatus(t.jid, BLOCK_ACTION);
      logger.warn(`[ANTI-CALL] Bloqueado (${t.tipo}): ${t.jid}${t.pnJid ? ` / ${t.pnJid}` : ""}`);
      return true;
    } catch (err) {
      ultimoErro = err;
      logger.error(`[ANTI-CALL] Falha ao bloquear (${t.tipo}) ${t.jid}: ${err?.message || err}`);
    }
  }

  if (isLid(jid)) {
    logger.error(`[ANTI-CALL] ${jid} é @lid e não foi possível resolver o PN. Atualize o Baileys/auth store com lid-mapping.`);
  } else if (ultimoErro) {
    logger.error(`[ANTI-CALL] Bloqueio falhou definitivamente para ${jid}: ${ultimoErro?.message || ultimoErro}`);
  }

  return false;
}

function extrairInfoCall(call) {
  const attrs = call?.attrs || {};
  const content = Array.isArray(call?.content) ? call.content : [];
  const offer = content.find((item) => item?.tag === "offer" || item?.tag === "offer_notice") || {};
  const offerAttrs = offer.attrs || {};

  const id = call?.id || attrs.id || attrs["call-id"] || offerAttrs.id || offerAttrs["call-id"];
  const from = call?.from || attrs.from || attrs.creator || offerAttrs.from || offerAttrs.creator || offerAttrs["call-creator"];
  const status = call?.status || attrs.status || offer.tag;

  return { id, from, status };
}

// IMPORTANTE: o bot NUNCA bloqueia contatos por chamada.
// Anti-call agora só rejeita a ligação, sem bloquear o número.
async function recusarEBloquear(conn, call) {
  const { id, from, status } = extrairInfoCall(call);
  if (status && status !== "offer" && status !== "ringing" && status !== "offer_notice") return;
  if (!id || !from) return;

  await conn.rejectCall(id, from).catch((err) => {
    logger.error(`[ANTI-CALL] Falha ao recusar ${from}: ${err?.message || err}`);
  });

  logger.warn(`[ANTI-CALL] Recusado (sem bloqueio): ${from}`);
}

async function handleCall(calls, conn) {
  const lista = Array.isArray(calls) ? calls : (calls ? [calls] : []);
  // Logger de diagnóstico roda SEMPRE.
  logCallRaw("baileys:call", lista);

  // As calls abertas por #playcall são acompanhadas por este listener GLOBAL.
  // O player fica associado ao callId correto em sistemas/call_music.js.
  await handleCallMusicEvent(lista, conn);

  if (!getAnticall()) return;
  for (const call of lista) {
    const attrs = call?.attrs || {};
    const id = call?.id || attrs.id || attrs["call-id"] || null;
    // Nunca deixar o anti-call rejeitar uma call iniciada pela própria Rayssa.
    if (isManagedCall(id)) continue;
    await recusarEBloquear(conn, call);
  }
}

async function handleCallVoip(event, conn) {
  // Evento dedicado do SystemZero: não passa pelo anti-call legado.
  await handleCallMusicEvent(event ? [event] : [], conn);
}

function registrarCallWS(conn) {
  if (!conn?.ws?.on || conn.__rayssaCallWsRegistrado) return;
  conn.__rayssaCallWsRegistrado = true;

  conn.ws.on("CB:call", async (node) => {
    // Captura o nó RAW de call direto do WebSocket.
    logCallRaw("ws:CB:call", node);

    if (!getAnticall()) return;
    await recusarEBloquear(conn, node);
  });

  logger.warn(`[CALL-RAW] Listener WS registrado. Arquivo: ${CALL_LOG_FILE}`);
}

export { handleCall, handleCallVoip, registrarCallWS, bloquearContato, logCallRaw };
