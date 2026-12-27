import axios from 'axios';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CONFIG_PATH = path.resolve(__dirname, '../../config.json');

function readConfig() {
  try { return JSON.parse(fs.readFileSync(CONFIG_PATH, 'utf8')); }
  catch { return {}; }
}

export function zoneConfig() {
  const cfg = readConfig();
  return {
    base: String(process.env.ZONE_API_URL || cfg.zone?.url || 'https://zone.api.br').replace(/\/+$/, ''),
    cdn: String(process.env.ZONE_CDN_URL || cfg.zone?.cdn || 'https://cdn.zone.api.br').replace(/\/+$/, ''),
    key: String(process.env.ZONE_API_KEY || cfg.zone?.apikey || '').trim(),
  };
}

export function requireZoneKey() {
  const { key } = zoneConfig();
  if (!key) throw new Error('Configure sua chave Zone em config.json (zone.apikey) ou na variável ZONE_API_KEY.');
  return key;
}

export async function zoneGet(route, params = {}, options = {}) {
  const { base, key } = zoneConfig();
  const query = { ...params };
  if (key && !query.apikey) query.apikey = key;
  const { data } = await axios.get(`${base}/${String(route).replace(/^\/+/, '')}`, {
    params: query,
    timeout: options.timeout || 90000,
    maxContentLength: 200 * 1024 * 1024,
    maxBodyLength: 200 * 1024 * 1024,
    validateStatus: s => s >= 200 && s < 500,
  });
  if (data?.status === false || data?.success === false || data?.error) {
    throw new Error(data.error || data.message || data.mensagem || 'A Zone API recusou a solicitação.');
  }
  return data;
}

export function collectMediaUrls(data) {
  const found = [];
  const seen = new Set();
  const mediaKeys = new Set(['download_url','url','video_url','video','audio_url','music_url','audio','play','play_url','hd','sd','src','link','media_url']);
  function walk(value, key = '') {
    if (!value) return;
    if (typeof value === 'string') {
      if (/^https?:\/\//i.test(value) && !/(?:youtube\.com\/watch|youtu\.be\/)/i.test(value) && (mediaKeys.has(key) || /\.(mp4|m4v|mov|webm|mp3|m4a|aac|ogg|jpg|jpeg|png|webp)(\?|$)/i.test(value))) {
        if (!seen.has(value)) { seen.add(value); found.push({ url: value, key }); }
      }
      return;
    }
    if (Array.isArray(value)) { for (const v of value) walk(v, key); return; }
    if (typeof value === 'object') {
      for (const [k, v] of Object.entries(value)) walk(v, k.toLowerCase());
    }
  }
  walk(data);
  return found;
}

export async function zoneSocialDownload(network, url) {
  const routes = {
    instagram: 'api/V2/instagram',
    facebook: 'api/V2/facebook',
    tiktok: 'api/v2/tiktok',
    kwai: 'api/v1/kwai',
    twitter: 'api/v2/twitter',
  };
  const route = routes[String(network).toLowerCase()];
  if (!route) throw new Error(`Rede não suportada pela integração Zone: ${network}`);
  const data = await zoneGet(route, { url }, { timeout: 120000 });
  const media = collectMediaUrls(data);
  if (!media.length) throw new Error(data?.message || data?.error || 'A Zone não retornou um link de mídia.');
  return { data, media, title: data.titulo || data.title || data.result?.title || '', author: data.autor?.username || data.author?.username || data.author || '' };
}

export function firstMediaUrl(data) {
  return collectMediaUrls(data)[0]?.url || null;
}

export async function sendZoneMedia(ctx, network, url) {
  const { data, media, title, author } = await zoneSocialDownload(network, url);
  const caption = [
    `╭━━━ ${network === 'instagram' ? '📸 INSTAGRAM' : network === 'facebook' ? '📘 FACEBOOK' : network === 'tiktok' ? '🎵 TIKTOK' : '🌐 DOWNLOAD'}`,
    title ? `├› 📝 ${String(title).slice(0, 180)}` : null,
    author ? `├› 👤 ${String(author).slice(0, 80)}` : null,
    '├› ✅ Baixado pela Zone API',
    '╰› 🩷 Rayssa MD',
  ].filter(Boolean).join('\n');
  for (const item of media.slice(0, 10)) {
    const u = item.url;
    const ext = (() => { try { return new URL(u).pathname.split('.').pop().toLowerCase(); } catch { return ''; } })();
    const key = item.key;
    const quoted = ctx.msg ? { quoted: ctx.msg } : undefined;
    if (/image|photo|thumb|cover/.test(key) || ['jpg','jpeg','png','webp'].includes(ext)) {
      await ctx.conn.sendMessage(ctx.jid || ctx.from, { image: { url: u }, caption }, quoted);
    } else if (/audio/.test(key) || ['mp3','m4a','aac','ogg'].includes(ext)) {
      await ctx.conn.sendMessage(ctx.jid || ctx.from, { audio: { url: u }, mimetype: ext === 'ogg' ? 'audio/ogg' : 'audio/mpeg', ptt: false }, quoted);
    } else {
      await ctx.conn.sendMessage(ctx.jid || ctx.from, { video: { url: u }, mimetype: 'video/mp4', caption }, quoted);
    }
  }
  return { count: Math.min(media.length, 10), data };
}

export async function zoneUploadBuffer(buffer, expiresInMinutes = 10, filename = 'media.bin', contentType = 'application/octet-stream') {
  const { cdn } = zoneConfig();
  const form = new FormData();
  form.append('file', new Blob([buffer], { type: contentType }), filename);
  form.append('temporary', 'true');
  form.append('expiresIn', String(expiresInMinutes));
  const response = await fetch(`${cdn}/api/v2/cdn/upload`, {
    method: 'POST', body: form, signal: AbortSignal.timeout(120000),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.url) throw new Error(data.error || data.message || `Upload Zone falhou (HTTP ${response.status}).`);
  return data.url;
}
