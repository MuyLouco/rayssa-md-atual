import { createRequire } from "node:module";
const require = createRequire(import.meta.url);

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — ajudantes/group_meta_cache.js  (v2)      \\
//   Cache em memória do conn.groupMetadata().               \\
//                                                            \\
//   v1: ao expirar o TTL, a mensagem ESPERAVA uma chamada    \\
//   de rede (até 4s de timeout) antes de seguir — gargalo   \\
//   de até ~3-4s em mensagens de grupo.                      \\
//                                                            \\
//   v2 (stale-while-revalidate):                            \\
//   - Se já existe QUALQUER entrada no cache (mesmo          \\
//     expirada), devolve ela NA HORA (síncrono, 0ms) e       \\
//     dispara um refresh em BACKGROUND se estiver expirada.  \\
//   - Só bloqueia (com timeout curto de 1.2s) na PRIMEIRA    \\
//     vez que vemos aquele grupo, e mesmo assim nunca lança  \\
//     erro: devolve um meta mínimo válido em caso de timeout.\\
//   - wireBaileysInvalidation continua atualizando na hora   \\
//     quando o WhatsApp notifica mudanças reais.             \\
// ════════════════════════════════════════════════════════ \\

// TTL agora é só um "ficou velho, atualiza em background quando puder".
// A invalidação por evento (groups.update / group-participants.update)
// já cobre o caso de mudança real — TTL longo é apenas fallback de drift.
const TTL_MS    = 20 * 60_000;     // 20min
const MAX_CHATS = 500;             // cap LRU
const FIRST_FETCH_TIMEOUT_MS = 1200; // timeout só na 1ª visita de um grupo

const cache = new Map();           // jid -> { meta, expira, ts }
const _refreshing = new Set();     // jids com refresh em background em andamento

function _metaVazio(jid) {
  return { id: jid, subject: null, desc: null, participants: [] };
}

function _gc() {
  // NUNCA remove por TTL expirado — entradas expiradas ainda são úteis
  // (stale) até serem revalidadas em background. Só aplica o cap LRU.
  if (cache.size > MAX_CHATS) {
    const ord = [...cache.entries()].sort((a, b) => a[1].ts - b[1].ts);
    for (const [jid] of ord.slice(0, cache.size - MAX_CHATS)) cache.delete(jid);
  }
}
setInterval(_gc, 5 * 60_000).unref?.();

/** Atualiza o cache em background, sem bloquear quem chamou. */
function _refreshEmBackground(conn, jid) {
  if (_refreshing.has(jid)) return; // já tem um refresh em andamento, não duplica
  _refreshing.add(jid);
  conn.groupMetadata(jid)
    .then((meta) => {
      const agora = Date.now();
      cache.set(jid, { meta, ts: agora, expira: agora + TTL_MS });
    })
    .catch(() => {
      // falhou — mantém o que já está no cache (stale), tenta de novo
      // na próxima vez que alguém pedir esse grupo.
    })
    .finally(() => {
      _refreshing.delete(jid);
    });
}

/**
 * Devolve groupMetadata.
 * - Se já existe no cache (mesmo expirado/stale): retorna IMEDIATAMENTE
 *   e, se estiver expirado, dispara refresh em background.
 * - Se NUNCA visto antes: busca com timeout curto (1.2s); em caso de
 *   timeout/erro, devolve um meta mínimo (não trava o pipeline) e
 *   continua tentando popular o cache em background.
 */
async function getGroupMeta(conn, jid) {
  if (!jid?.endsWith("@g.us")) return null;
  const agora = Date.now();
  const e = cache.get(jid);

  if (e) {
    if (e.expira <= agora) _refreshEmBackground(conn, jid);
    return e.meta;
  }

  // Primeira vez vendo esse grupo — precisa buscar, mas com timeout curto
  // e SEM lançar erro: na pior hipótese devolve meta mínimo e segue a vida.
  try {
    const meta = await Promise.race([
      conn.groupMetadata(jid),
      new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), FIRST_FETCH_TIMEOUT_MS)),
    ]);
    cache.set(jid, { meta, ts: agora, expira: agora + TTL_MS });
    return meta;
  } catch {
    // Não bloqueia a mensagem — segue com meta vazio e tenta de novo em background.
    _refreshEmBackground(conn, jid);
    return _metaVazio(jid);
  }
}

/** Invalida o cache de um grupo (chame após alterações que você fizer). */
function invalidate(jid) {
  if (jid) cache.delete(jid);
}

/** Invalida tudo. */
function invalidateAll() {
  cache.clear();
}

/**
 * Plugue no Baileys para invalidar automaticamente o cache quando o WhatsApp
 * notifica que algo mudou no grupo.
 *
 *   const { wireBaileysInvalidation } = require("./group_meta_cache.js");
 *   wireBaileysInvalidation(sock.ev);
 */
function wireBaileysInvalidation(ev) {
  if (!ev?.on) return;
  const inv = ({ id }) => invalidate(id);
  ev.on("groups.update",            (arr) => Array.isArray(arr) && arr.forEach(inv));
  ev.on("group-participants.update", (e)  => invalidate(e?.id));
}

function stats() {
  return { entries: cache.size, refreshing: _refreshing.size };
}

export { getGroupMeta, invalidate, invalidateAll, wireBaileysInvalidation, stats };
