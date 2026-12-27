import { getGroupConfig } from '../banco/db.js';
import { logger } from '../ferramentas/logger.js';
import { sendZoneMedia, requireZoneKey } from '../lib/zone.js';

const RX_INSTA = /https?:\/\/(?:www\.)?instagram\.com\/(?:reel|p|tv|stories)\/[^\s"'<>]+/i;
const recent = new Map();
function recente(jid, url) {
  const key = `${jid}::${url}`, now = Date.now(), prev = recent.get(key) || 0;
  if (now - prev < 30000) return true;
  recent.set(key, now);
  if (recent.size > 200) for (const [k,t] of recent) if (now-t > 120000) recent.delete(k);
  return false;
}
export async function checkAutoInsta(ctx) {
  if (!ctx.eGrupo || getGroupConfig(ctx.jid, 'autoinsta', 'off') !== 'on') return false;
  const match = (ctx.texto || '').match(RX_INSTA);
  if (!match || recente(ctx.jid, match[0])) return false;
  try {
    requireZoneKey();
    await ctx.react('⏳');
    await sendZoneMedia(ctx, 'instagram', match[0]);
    await ctx.react('✅');
  } catch (e) {
    logger.warn(`[AUTO-INSTA/ZONE] ${e.message}`);
    try { await ctx.react('❌'); } catch {}
  }
  return false;
}
