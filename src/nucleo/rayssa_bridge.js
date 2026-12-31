import WebSocket from 'ws';
import { logger } from '../ferramentas/logger.js';
import { createControlRegistry } from './painel/control_registry.js';

let activeSiteSend = null;
export function enviarEventoSite(type, payload = {}) {
  try { return typeof activeSiteSend === 'function' ? activeSiteSend(type, payload) : false; } catch { return false; }
}

export function iniciarRayssaBridge({ onSiteEvent = async () => {} } = {}) {
  // O bot e o backend rodam no mesmo servidor Waifly. Use loopback por padrão
  // para não depender do DNS/Cloudflare do domínio público na comunicação interna.
  const internalPort = process.env.PORT || process.env.RAYSSA_SITE_PORT || '27306';
  const url = String(process.env.BRIDGE_URL || `ws://127.0.0.1:${internalPort}`).trim().replace(/\/$/, '');
  const apiKey = String(process.env.BOT_API_KEY || '').trim();

  if (!url || !apiKey) {
    logger.warn('[BRIDGE] BRIDGE_URL/BOT_API_KEY ausentes; integração com o site desativada.');
    return null;
  }

  const registry = createControlRegistry({ apiKey });
  let ws = null;
  let reconnectTimer = null;
  let stopped = false;

  const send = (type, payload = {}) => {
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    ws.send(JSON.stringify({ type, payload }));
    return true;
  };

  const invoke = async (event) => {
    const requestId = String(event?.id || '');
    const action = String(event?.payload?.action || '').trim();
    const args = event?.payload?.args && typeof event.payload.args === 'object' && !Array.isArray(event.payload.args) ? event.payload.args : {};
    if (!action) {
      send('control.error', { requestId, action, error: 'invalid_action', detail: 'Ação vazia.' });
      return;
    }
    try {
      const data = await registry.invoke(action, args, { source: event?.source || 'owner' });
      if (action !== "call.player.list") logger.info(`[PAINEL] ✅ ${action}`);
      send('control.result', { requestId, action, ok: true, data });
    } catch (err) {
      logger.warn(`[PAINEL] ❌ ${action}: ${err?.message || err}`);
      send('control.error', { requestId, action, ok: false, error: 'action_failed', detail: String(err?.message || err).slice(0, 300) });
    }
  };

  const legacyMap = {
    'whatsapp.groups.list': ['whatsapp.groups.list', () => ({})],
    'whatsapp.group.send': ['whatsapp.group.send', p => ({ groupToken: p?.groupToken, message: p?.message })],
    'rent.list': ['rent.list', () => ({})],
    'rent.renew': ['rent.renew', p => ({ rentToken: p?.rentToken, days: p?.days })],
    'rent.cancel': ['rent.cancel', p => ({ rentToken: p?.rentToken })],
  };

  const handleLegacy = async (event) => {
    const mapped = legacyMap[event?.type];
    if (!mapped) return false;
    const [action, buildArgs] = mapped;
    const requestId = String(event?.id || '');
    try {
      const data = await registry.invoke(action, buildArgs(event?.payload || {}), { source: 'legacy' });
      if (event.type === 'whatsapp.groups.list') send('whatsapp.groups.list', { requestId, groups: data.groups || [] });
      else if (event.type === 'whatsapp.group.send') send('whatsapp.group.sent', { requestId, ...data });
      else if (event.type === 'rent.list') send('rent.list', { requestId, rents: data.rents || [] });
      else if (event.type === 'rent.renew') send('rent.renewed', { requestId, ...data });
      else if (event.type === 'rent.cancel') send('rent.cancelled', { requestId, ...data });
    } catch (err) {
      const type = String(event?.type || '').startsWith('rent.') ? 'rent.error' : 'whatsapp.group.error';
      send(type, { requestId, error: 'action_failed', detail: String(err?.message || err).slice(0, 280) });
    }
    return true;
  };

  const connect = () => {
    if (stopped) return;
    ws = new WebSocket(`${url}/ws/bot`, { headers: { Authorization: `Bearer ${apiKey}` } });
    ws.on('open', () => {
      logger.info('[BRIDGE] 🌐 Rayssa conectada à API/site');
      activeSiteSend = send;
      const verifyPhone=String(global.conn?.user?.id||'').split(':')[0].split('@')[0].replace(/\D/g,'');
      send('control.hello', { protocol: 1, capabilities: registry.list(), verifyPhone });
    });

    ws.on('message', async raw => {
      try {
        if (raw.length > 9 * 1024 * 1024) throw new Error('Evento maior que o limite.');
        const event = JSON.parse(raw.toString());
        // Falhas em listeners auxiliares do site não podem bloquear os comandos do painel.
        try { await onSiteEvent(event); }
        catch (err) { logger.warn(`[BRIDGE] Listener do site falhou: ${err?.message || err}`); }
        if (event.type === 'bridge.ping') { send('bridge.pong', { message: `Rayssa recebeu: ${event.payload?.message || ''}` }); return; }
        if (event.type === 'control.invoke') { await invoke(event); return; }
        await handleLegacy(event);
      } catch (err) {
        logger.error(`[BRIDGE] Erro no evento do site: ${err?.message || err}`);
      }
    });

    ws.on('close', () => {
      if (activeSiteSend === send) activeSiteSend = null;
      ws = null;
      if (!stopped) reconnectTimer = setTimeout(connect, 3000);
    });
    ws.on('error', err => logger.warn(`[BRIDGE] WebSocket: ${err?.message || err}`));
  };

  connect();
  return {
    send,
    capabilities: () => registry.list(),
    stop() {
      stopped = true;
      clearTimeout(reconnectTimer);
      if (activeSiteSend === send) activeSiteSend = null;
      try { ws?.close(); } catch {}
    },
  };
}
