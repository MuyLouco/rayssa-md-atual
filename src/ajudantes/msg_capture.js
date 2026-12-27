// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — ajudantes/msg_capture.js  (v3 LID fix)    \\
// ════════════════════════════════════════════════════════ \\

const SNET = "@s.whatsapp.net";
const LID = "@lid";

function onlyDigits(s) { return String(s || "").replace(/\D/g, ""); }
function stripDevice(jid) {
  const s = String(jid || "").trim();
  const at = s.indexOf("@");
  if (at < 0) return s;
  return `${s.slice(0, at).split(":")[0]}${s.slice(at)}`;
}

function normalizeUserJid(jid) {
  if (!jid) return null;
  const s = stripDevice(jid);
  if (s.endsWith(SNET) || s.endsWith(LID)) return s;
  const num = onlyDigits(String(s).split("@")[0].split(":")[0]);
  return num ? `${num}${SNET}` : null;
}

function parsePipe(body, cmdRegex) {
  const raw = String(body || "").replace(cmdRegex, "").trim();
  if (!raw.includes("|")) {
    return { remoteGroup: null, alvoJid: null, texto: raw };
  }
  const parts = raw.split("|").map(p => p.trim());
  const first = parts[0];
  if (!first || !first.endsWith("@g.us")) {
    return { remoteGroup: null, alvoJid: null, texto: raw };
  }
  const remoteGroup = first;
  const alvoRaw = (parts[1] || "").replace(/^@/, "").trim();
  const alvoJid = alvoRaw ? normalizeUserJid(alvoRaw) : null;
  const texto = parts.slice(2).join("|").trim();
  return { remoteGroup, alvoJid, texto };
}

function capturarProximaMsg(sock, filtro, timeoutMs = 5 * 60_000) {
  return new Promise(resolve => {
    let finished = false;
    const finish = (val) => {
      if (finished) return;
      finished = true;
      try { sock.ev.off("messages.upsert", listener); } catch {}
      clearTimeout(timer);
      resolve(val);
    };
    const listener = ({ messages, type }) => {
      if (type !== "notify") return;
      for (const incoming of messages || []) {
        if (!incoming?.key) continue;
        if (incoming.key.fromMe) continue;
        try {
          if (filtro(incoming)) { finish(incoming); return; }
        } catch {}
      }
    };
    const timer = setTimeout(() => finish(null), timeoutMs);
    sock.ev.on("messages.upsert", listener);
  });
}

async function relaySpoof(sock, jidDestino, texto, messageId, mentions, opts = {}) {
  const mentionsClean = Array.isArray(mentions)
    ? Array.from(new Set(mentions.map(normalizeUserJid).filter(Boolean)))
    : [];

  const conteudo = {
    extendedTextMessage: {
      text: String(texto ?? ""),
      contextInfo: mentionsClean.length ? { mentionedJid: mentionsClean } : undefined,
    },
  };

  const relayOpts = {};
  if (messageId) relayOpts.messageId = messageId;

  if (opts.participant) {
    const jid = typeof opts.participant === "string" ? opts.participant : opts.participant?.jid;
    const normalized = normalizeUserJid(jid);
    if (normalized) relayOpts.participant = { jid: normalized, count: 0 };
  }

  return sock.relayMessage(jidDestino, conteudo, relayOpts);
}

async function relaySpoofPairwiseMulti(sock, jidDestino, texto, messageId, alvos = []) {
  const jids = Array.from(new Set((alvos || []).map(normalizeUserJid).filter(Boolean)));
  const results = [];
  for (const jid of jids) {
    try {
      await relaySpoof(sock, jidDestino, texto, messageId, jids, { participant: jid });
      results.push({ jid, ok: true });
    } catch (e) {
      results.push({ jid, ok: false, err: e?.message || String(e) });
    }
    await new Promise(r => setTimeout(r, 90));
  }
  return results;
}

function sameUser(a, b) {
  if (!a || !b) return false;
  const aa = stripDevice(a), bb = stripDevice(b);
  if (aa === bb) return true;
  return onlyDigits(String(aa).split("@")[0].split(":")[0])
      === onlyDigits(String(bb).split("@")[0].split(":")[0]);
}

export {
  parsePipe,
  capturarProximaMsg,
  relaySpoof,
  relaySpoofPairwiseMulti,
  normalizeUserJid,
  sameUser,
  onlyDigits,
};
