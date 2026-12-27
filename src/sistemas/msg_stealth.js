import {
  generateWAMessageFromContent,
  generateMessageIDV2,
  jidNormalizedUser,
} from "../lib/baileys.js";
import { logger } from "../ferramentas/logger.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — sistemas/msg_stealth.js  (v4 — FIX LID)  \\
//   Corrige !msgusu / !msgadm / !msgmembros quando o grupo \\
//   usa @lid: entrega pairwise usando o JID real do membro  \\
//   no grupo, sem transformar LID em número falso.          \\
// ════════════════════════════════════════════════════════ \\

const SNET = "@s.whatsapp.net";
const LID = "@lid";

function onlyDigits(s) { return String(s || "").replace(/\D/g, ""); }
function stripDevice(jid) {
  const s = String(jid || "").trim();
  const at = s.indexOf("@");
  if (at < 0) return s;
  const user = s.slice(0, at).split(":")[0];
  return `${user}${s.slice(at)}`;
}
function userPart(jid) { return String(jid || "").split("@")[0].split(":")[0]; }
function isUserJid(jid) { return /@(s\.whatsapp\.net|lid)$/i.test(stripDevice(jid)); }
function toPhoneJid(raw) {
  const num = onlyDigits(userPart(raw));
  return num ? `${num}${SNET}` : null;
}

function participantCandidates(p) {
  if (!p) return [];
  if (typeof p === "string") return [stripDevice(p)].filter(Boolean);
  return [p.id, p.phoneNumber, p.jid, p.lid]
    .map(v => stripDevice(v || ""))
    .filter(Boolean)
    .flatMap(v => {
      if (v.includes("@")) return [v];
      const d = onlyDigits(v);
      return d ? [`${d}${LID}`, `${d}${SNET}`] : [];
    });
}

function sameIdentity(a, b) {
  const aa = stripDevice(a);
  const bb = stripDevice(b);
  if (!aa || !bb) return false;
  if (aa === bb) return true;
  const au = userPart(aa);
  const bu = userPart(bb);
  return !!au && au === bu;
}

function findParticipant(rawJid, groupMeta) {
  const raw = stripDevice(rawJid);
  const rawNum = onlyDigits(userPart(raw));
  const parts = groupMeta?.participants || [];
  for (const p of parts) {
    const cands = participantCandidates(p);
    if (cands.some(c => sameIdentity(c, raw))) return p;
    if (rawNum && cands.some(c => onlyDigits(userPart(c)) === rawNum)) return p;
  }
  return null;
}

function bestParticipantJid(p, fallback) {
  if (!p) return stripDevice(fallback);
  // Para entrega pairwise em grupos com LID, o WhatsApp espera o id real do participante.
  const id = stripDevice(p.id || "");
  if (isUserJid(id)) return id;
  const phone = stripDevice(p.phoneNumber || "");
  if (isUserJid(phone)) return phone;
  const lid = stripDevice(p.lid || "");
  if (lid) return lid.endsWith(LID) ? lid : `${onlyDigits(lid)}${LID}`;
  return stripDevice(fallback);
}

function mentionJidFor(p, fallback) {
  const phone = stripDevice(p?.phoneNumber || "");
  if (phone.endsWith(SNET)) return phone;
  const id = stripDevice(p?.id || "");
  if (id.endsWith(SNET)) return id;
  return toPhoneJid(fallback) || stripDevice(fallback);
}

function resolveTarget(rawJid, groupMeta) {
  if (!rawJid) return null;
  let raw = stripDevice(String(rawJid).trim());
  if (!raw) return null;

  if (!raw.includes("@")) {
    const d = onlyDigits(raw);
    if (!d) return null;
    raw = `${d}${SNET}`;
  }

  const p = findParticipant(raw, groupMeta);
  const deliveryJid = bestParticipantJid(p, raw);
  if (!isUserJid(deliveryJid)) return null;

  return {
    deliveryJid,
    mentionJid: mentionJidFor(p, raw),
  };
}

function resolveTargetJid(rawJid, groupMeta) {
  return resolveTarget(rawJid, groupMeta)?.deliveryJid || null;
}

function log(msg, extra) {
  const line = `[msg_stealth] ${msg}${extra !== undefined ? " " + (typeof extra === "string" ? extra : JSON.stringify(extra)) : ""}`;
  console.log(line);
  try { logger?.info?.(line); } catch {}
}

async function entregarPairwise(sock, groupJid, targetJid, texto, mentionsClean, userJid) {
  const attempts = [
    {
      nome: "sendMessage+{jid,count:0}",
      run: async () => {
        const messageId = typeof generateMessageIDV2 === "function" ? generateMessageIDV2(sock.user?.id) : undefined;
        const res = await sock.sendMessage(
          groupJid,
          { text: texto, mentions: mentionsClean.length ? mentionsClean : undefined },
          { messageId, participant: { jid: targetJid, count: 0 } }
        );
        return res?.key?.id || messageId || "ok";
      },
    },
    {
      nome: "sendMessage+string",
      run: async () => {
        const messageId = typeof generateMessageIDV2 === "function" ? generateMessageIDV2(sock.user?.id) : undefined;
        const res = await sock.sendMessage(
          groupJid,
          { text: texto, mentions: mentionsClean.length ? mentionsClean : undefined },
          { messageId, participant: targetJid }
        );
        return res?.key?.id || messageId || "ok";
      },
    },
    {
      nome: "relayMessage+{jid,count:0}",
      run: async () => {
        const conteudo = {
          extendedTextMessage: {
            text: texto,
            contextInfo: mentionsClean.length ? { mentionedJid: mentionsClean } : undefined,
          },
        };
        const msg = generateWAMessageFromContent(groupJid, conteudo, { userJid });
        if (!msg?.key?.id || !msg?.message) throw new Error("generateWAMessageFromContent vazio");
        await sock.relayMessage(groupJid, msg.message, {
          messageId: msg.key.id,
          participant: { jid: targetJid, count: 0 },
        });
        return msg.key.id;
      },
    },
    {
      nome: "relayMessage+string",
      run: async () => {
        const conteudo = {
          extendedTextMessage: {
            text: texto,
            contextInfo: mentionsClean.length ? { mentionedJid: mentionsClean } : undefined,
          },
        };
        const msg = generateWAMessageFromContent(groupJid, conteudo, { userJid });
        if (!msg?.key?.id || !msg?.message) throw new Error("generateWAMessageFromContent vazio");
        await sock.relayMessage(groupJid, msg.message, {
          messageId: msg.key.id,
          participant: targetJid,
        });
        return msg.key.id;
      },
    },
  ];

  const erros = [];
  for (const a of attempts) {
    try {
      const id = await a.run();
      log(`entrega OK via "${a.nome}" p/ ${targetJid} id=${id}`);
      return { ok: true, via: a.nome, id };
    } catch (e) {
      const msg = e?.message || String(e);
      erros.push(`${a.nome}: ${msg}`);
      log(`tentativa "${a.nome}" p/ ${targetJid} FALHOU: ${msg}`);
    }
  }
  return { ok: false, erros };
}

async function enviarMsgOculta(sock, groupJid, alvos, texto, opts = {}) {
  if (!sock || !groupJid) {
    log("chamado sem sock/groupJid", { hasSock: !!sock, groupJid });
    return { ok: 0, fail: 0, skipped: (alvos || []).length };
  }

  const groupMeta = opts.groupMeta || null;
  log("iniciando", {
    groupJid,
    totalAlvos: (alvos || []).length,
    temGroupMeta: !!groupMeta,
    participantsMeta: groupMeta?.participants?.length || 0,
  });

  const seen = new Set();
  const targets = [];
  for (const raw of (alvos || [])) {
    const resolved = resolveTarget(raw, groupMeta);
    if (!resolved?.deliveryJid) {
      log(`alvo ignorado (não resolvido): ${raw}`);
      continue;
    }
    if (seen.has(resolved.deliveryJid)) continue;
    seen.add(resolved.deliveryJid);
    targets.push(resolved);
  }

  log("alvos resolvidos", targets.map(t => t.deliveryJid));

  if (!targets.length) {
    return { ok: 0, fail: 0, skipped: (alvos || []).length };
  }

  const rawUserJid = sock.user?.id;
  const userJid = rawUserJid
    ? (typeof jidNormalizedUser === "function" ? jidNormalizedUser(rawUserJid) : String(rawUserJid))
    : undefined;

  const mentionsClean = Array.isArray(opts.mentions)
    ? Array.from(new Set(
        opts.mentions
          .map(m => resolveTarget(m, groupMeta)?.mentionJid || toPhoneJid(m))
          .filter(Boolean)
      ))
    : Array.from(new Set(targets.map(t => t.mentionJid).filter(Boolean)));

  const delayMs = typeof opts.delayMs === "number" ? opts.delayMs : 120;

  let ok = 0, fail = 0;
  for (const target of targets) {
    const r = await entregarPairwise(sock, groupJid, target.deliveryJid, String(texto ?? ""), mentionsClean, userJid);
    if (r.ok) ok++;
    else {
      fail++;
      console.error(`[msg_stealth] TODAS as tentativas falharam p/ ${target.deliveryJid}:`, r.erros);
      logger?.warn?.(`[msg_stealth] entrega definitivamente falhou p/ ${target.deliveryJid}`);
    }
    if (delayMs > 0) await new Promise(r => setTimeout(r, delayMs));
  }

  log("resultado final", { ok, fail });
  return { ok, fail, skipped: Math.max(0, (alvos || []).length - targets.length) };
}

export { enviarMsgOculta, resolveTargetJid, resolveTarget };
