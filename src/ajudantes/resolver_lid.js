
// ════════════════════════════════════════════════════════
//   RAYSSA MD — ajudantes/resolver_lid.js
//   Resolve um @lid para o número real consultando os
//   participantes dos grupos do bot. Usado por listrent,
//   lastrent, veraluguel, etc.
// ════════════════════════════════════════════════════════

let _allGroupsCache = { at: 0, list: [] };
async function _listarTodosGrupos(conn) {
  const agora = Date.now();
  if (agora - _allGroupsCache.at < 60_000 && _allGroupsCache.list.length) {
    return _allGroupsCache.list;
  }
  try {
    const all = await conn.groupFetchAllParticipating();
    _allGroupsCache = { at: agora, list: Object.values(all || {}) };
  } catch { _allGroupsCache = { at: agora, list: [] }; }
  return _allGroupsCache.list;
}

function _matchLidEmParticipants(parts, lidId) {
  for (const p of (parts || [])) {
    const lidField = (p.lid || "").split("@")[0];
    const idField  = (p.id  || "").endsWith("@lid") ? p.id.split("@")[0] : "";
    if (lidField === lidId || idField === lidId) {
      const real = (p.id && !p.id.endsWith("@lid")) ? p.id : (p.phoneNumber || p.jid || "");
      const num  = String(real).replace(/@(s\.whatsapp\.net|lid)$/, "").replace(/\D/g, "");
      if (num) return num;
    }
  }
  return null;
}

/**
 * Resolve um JID/@lid/numero para o número real (só dígitos), ou null.
 *   - se `valor` já é telefone real → devolve direto.
 *   - se é @lid → tenta resolver via participantes do grupo informado,
 *     e depois via todos os grupos do bot.
 *
 * @param {object} conn       conexão Baileys
 * @param {string} groupJid   grupo "de origem" para tentar primeiro
 * @param {string} valor      cliente (JID, @lid ou número puro)
 */
async function resolverNumeroReal(conn, groupJid, valor) {
  const raw = String(valor || "").trim();
  if (!raw) return null;

  const isLid = raw.endsWith("@lid");
  const rawId = raw.replace(/@(s\.whatsapp\.net|lid)$/, "").replace(/\D/g, "");
  if (!rawId) return null;
  if (!isLid) return rawId;

  // 1) grupo de origem
  try {
    const meta = await conn.groupMetadata(groupJid);
    const hit = _matchLidEmParticipants(meta?.participants, rawId);
    if (hit) return hit;
  } catch {}

  // 2) todos os grupos do bot
  try {
    const grupos = await _listarTodosGrupos(conn);
    for (const g of grupos) {
      const hit = _matchLidEmParticipants(g?.participants, rawId);
      if (hit) return hit;
    }
  } catch {}

  return null;
}

export { resolverNumeroReal, _listarTodosGrupos, _matchLidEmParticipants };
