import { PREFIX } from "../config/config.js";

export function extractText(m) {
  const msg = m.message || {};
  return (
    msg.conversation ||
    msg.extendedTextMessage?.text ||
    msg.imageMessage?.caption ||
    msg.videoMessage?.caption ||
    ""
  ).trim();
}

export function parseCommand(text) {
  if (!text.startsWith(PREFIX)) return null;
  const body = text.slice(PREFIX.length).trim();
  if (!body) return null;
  const [cmd, ...args] = body.split(/\s+/);
  return { cmd: cmd.toLowerCase(), args, raw: body.slice(cmd.length).trim() };
}

export function userId(m) {
  return (m.key.participant || m.key.remoteJid || "").split("@")[0];
}

export function reply(sock, m, text) {
  return sock.sendMessage(m.key.remoteJid, { text }, { quoted: m });
}

export async function isGroupAdmin(sock, groupId, jid) {
  try {
    const meta = await sock.groupMetadata(groupId);
    const p = meta.participants.find((x) => x.id === jid);
    return p?.admin === "admin" || p?.admin === "superadmin";
  } catch {
    return false;
  }
}

export function fmt(n) {
  return Number(n).toLocaleString("pt-BR");
}

export function cooldownLeft(ts, ms) {
  if (!ts) return 0;
  const left = ts + ms - Date.now();
  return left > 0 ? left : 0;
}

export function humanTime(ms) {
  const s = Math.ceil(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.ceil(s / 60);
  if (m < 60) return `${m}min`;
  const h = Math.ceil(m / 60);
  return `${h}h`;
}
