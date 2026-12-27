import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { db } from '../banco/db.js';
import { getSocket } from '../nucleo/conexao/estado.js';

const require = createRequire(import.meta.url);
let sharp = null;
try { sharp = require('sharp'); } catch {}

const BASE_URL = () => String(process.env.PUBLIC_SITE_URL || 'https://rayssamd.shop').trim().replace(/\/$/, '');
const MAX_UPLOAD_BYTES = 6 * 1024 * 1024;
const GLOBAL_COOLDOWN_MS = 2 * 60 * 1000;

try {
  db.exec(`
    CREATE TABLE IF NOT EXISTS ppp_sessions (
      token TEXT PRIMARY KEY,
      group_jid TEXT NOT NULL,
      group_name TEXT,
      active INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL,
      ended_at INTEGER,
      pin_id TEXT,
      total_sent INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS idx_ppp_group_active ON ppp_sessions(group_jid, active);
  `);
  try { db.exec('ALTER TABLE ppp_sessions ADD COLUMN last_sent_at INTEGER'); } catch {}
} catch {}

const qActiveByGroup = db.prepare('SELECT * FROM ppp_sessions WHERE group_jid=? AND active=1 ORDER BY created_at DESC LIMIT 1');
const qByToken = db.prepare('SELECT * FROM ppp_sessions WHERE token=? LIMIT 1');
const qInsert = db.prepare('INSERT INTO ppp_sessions(token,group_jid,group_name,active,created_at) VALUES(?,?,?,1,?)');
const qSetPin = db.prepare('UPDATE ppp_sessions SET pin_id=? WHERE token=?');
const qEnd = db.prepare('UPDATE ppp_sessions SET active=0, ended_at=? WHERE token=?');
const qBump = db.prepare('UPDATE ppp_sessions SET total_sent=total_sent+1 WHERE token=?');

function newToken() { return randomBytes(18).toString('base64url'); }
export function pppPublicUrl(token) { const base = BASE_URL(); return base ? `${base}/ppp/${encodeURIComponent(token)}` : ''; }
export function getActivePppByGroup(groupJid) { return qActiveByGroup.get(String(groupJid || '')) || null; }
export function getPppByToken(token) { return qByToken.get(String(token || '')) || null; }

export async function startPpp(groupJid, groupName='Grupo') {
  const old = getActivePppByGroup(groupJid);
  if (old) return { row: old, created: false, url: pppPublicUrl(old.token) };
  const token = newToken();
  qInsert.run(token, String(groupJid), String(groupName || 'Grupo').slice(0,120), Date.now());
  const row = getPppByToken(token);
  return { row, created: true, url: pppPublicUrl(token) };
}

export function setPppPin(token, pinId) { qSetPin.run(String(pinId || ''), String(token)); }
export function endPpp(token) { qEnd.run(Date.now(), String(token)); return getPppByToken(token); }

export async function getPppPublicSession(token) {
  const row = getPppByToken(token);
  if (!row || !row.active) throw new Error('Este PPP não está mais ativo.');
  const conn = getSocket();
  if (!conn) throw new Error('Rayssa está offline.');
  let groupName = String(row.group_name || 'Grupo');
  try { groupName = String((await conn.groupMetadata(row.group_jid))?.subject || groupName); } catch {}
  return {
    groupName,
    totalSent: Number(row.total_sent || 0),
    maxUploadBytes: MAX_UPLOAD_BYTES,
    pollOptions: ['Pego 😏', 'Penso 🤔', 'Passo 🏃'],
    cooldownMs: GLOBAL_COOLDOWN_MS,
    nextSendAt: Number(row.last_sent_at || 0) ? Number(row.last_sent_at) + GLOBAL_COOLDOWN_MS : 0,
    serverNow: Date.now(),
  };
}

function sniffImage(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpeg';
  if (buf.subarray(0,8).equals(Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a]))) return 'png';
  if (buf.toString('ascii',0,4) === 'RIFF' && buf.toString('ascii',8,12) === 'WEBP') return 'webp';
  return null;
}

async function normalizeImage(input) {
  if (!Buffer.isBuffer(input) || !input.length) throw new Error('Escolha uma foto.');
  if (input.length > MAX_UPLOAD_BYTES) throw new Error('A foto é muito grande. Máximo: 6 MB.');
  const kind = sniffImage(input);
  if (!kind) throw new Error('Formato não suportado. Use JPG, PNG ou WebP.');
  if (!sharp) return input;
  try {
    return await sharp(input, { failOn: 'error', limitInputPixels: 40_000_000 })
      .rotate()
      .resize({ width: 1800, height: 1800, fit: 'inside', withoutEnlargement: true })
      .jpeg({ quality: 88, mozjpeg: true })
      .toBuffer();
  } catch {
    throw new Error('Não consegui processar essa foto. Tente outra.');
  }
}

const recentGroupSends = new Map();
function groupBurstGuard(groupJid) {
  const now = Date.now(), last = recentGroupSends.get(groupJid) || 0;
  if (now - last < 1800) throw new Error('Outro envio acabou de entrar. Aguarde um instante.');
  recentGroupSends.set(groupJid, now);
}

export async function submitPpp(token, imageBase64) {
  const row = getPppByToken(token);
  if (!row || !row.active) throw new Error('Este PPP foi encerrado.');
  const raw = String(imageBase64 || '');
  if (!raw || raw.length > Math.ceil(MAX_UPLOAD_BYTES * 4 / 3) + 256) throw new Error('Foto ausente ou grande demais.');
  let input;
  try { input = Buffer.from(raw, 'base64'); } catch { throw new Error('Foto inválida.'); }
  const image = await normalizeImage(input);
  const conn = getSocket();
  if (!conn) throw new Error('Rayssa está offline.');

  // Cooldown global do PPP: uma foto a cada 2 minutos por grupo.
  // A reserva é atômica no SQLite para impedir dois celulares de enviarem juntos.
  const now = Date.now();
  const reserve = db.prepare(`
    UPDATE ppp_sessions
       SET last_sent_at=?
     WHERE token=? AND active=1
       AND (last_sent_at IS NULL OR last_sent_at <= ?)
  `).run(now, String(token), now - GLOBAL_COOLDOWN_MS);
  if (!reserve.changes) {
    const fresh = getPppByToken(token);
    const retryAfter = Math.max(1, Math.ceil(((Number(fresh?.last_sent_at || now) + GLOBAL_COOLDOWN_MS) - now) / 1000));
    const err = new Error(`Aguarde ${retryAfter}s para a próxima foto.`);
    err.code = 'PPP_GLOBAL_COOLDOWN';
    err.retryAfter = retryAfter;
    throw err;
  }

  groupBurstGuard(row.group_jid);
  const number = Number(row.total_sent || 0) + 1;
  try {
    const photo = await conn.sendMessage(row.group_jid, {
      image,
      caption: `👀 *PPP #${number}*\n\n_Pego, penso ou passo?_`,
    });

    await conn.sendMessage(row.group_jid, {
      poll: {
        name: `PPP #${number} — qual é a sua?`,
        values: ['Pego 😏', 'Penso 🤔', 'Passo 🏃'],
        selectableCount: 1,
      },
    }, photo?.key ? { quoted: photo } : undefined);

    qBump.run(String(token));
    return { ok: true, number, nextSendAt: now + GLOBAL_COOLDOWN_MS, cooldownMs: GLOBAL_COOLDOWN_MS };
  } catch (e) {
    // Se o WhatsApp falhar, libera o slot novamente.
    db.prepare('UPDATE ppp_sessions SET last_sent_at=NULL WHERE token=? AND last_sent_at=?').run(String(token), now);
    throw e;
  }
}
