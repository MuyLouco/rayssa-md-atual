import { getGroupConfig } from '../banco/db.js';
import { logger } from '../ferramentas/logger.js';
import { sendZoneMedia, requireZoneKey } from '../lib/zone.js';

const RX_TIKTOK = /https?:\/\/(?:[a-z0-9-]+\.)?(?:tiktok\.com|vm\.tiktok\.com|vt\.tiktok\.com)\/\S+/i;
const recent = new Map();
function recente(jid, url) {
  const key = `${jid}::${url}`, now = Date.now(), prev = recent.get(key) || 0;
  if (now - prev < 30000) return true;
  recent.set(key, now);
  if (recent.size > 200) for (const [k,t] of recent) if (now-t > 120000) recent.delete(k);
  return false;
}
export async function checkAutoTtk(ctx) {
  if (!ctx.eGrupo || getGroupConfig(ctx.jid, 'autottk', 'off') !== 'on') return false;
  const match = (ctx.texto || '').match(RX_TIKTOK);
  if (!match || recente(ctx.jid, match[0])) return false;
  try {
    requireZoneKey();
    await ctx.react('⏳');
    await sendZoneMedia(ctx, 'tiktok', match[0]);
    await ctx.react('✅');
  } catch (e) {
    logger.warn(`[AUTO-TTK/ZONE] ${e.message}`);
    try { await ctx.react('❌'); } catch {}
  }
  return false;
}
