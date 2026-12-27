// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — config/grupos.js                            \\
//   Grupo de testes oficial da Rayssa MD.                    \\
//   Resolve o JID a partir do link de convite, sem precisar   \\
//   guardar o JID fixo no código (que pode mudar).            \\
// ════════════════════════════════════════════════════════ \\

export const GRUPO_TESTE_RAYSSA_INVITE = "https://chat.whatsapp.com/EPoQ3vyrGvjAVxH9oD7lCs";
export const GRUPO_TESTE_RAYSSA_CODIGO = "EPoQ3vyrGvjAVxH9oD7lCs";

// Cache do JID resolvido
let _grupoTesteJid = null;

async function getGrupoTesteRayssaJid(conn) {
  if (_grupoTesteJid) return _grupoTesteJid;

  // 1) Se o bot já participa do grupo, tenta achar direto pelos metadados
  //    dos grupos participantes (mais confiável, não depende do link).
  try {
    if (typeof conn?.groupFetchAllParticipating === "function") {
      const grupos = await conn.groupFetchAllParticipating();
      for (const g of Object.values(grupos || {})) {
        if (g?.subject && /teste/i.test(g.subject) && /rayssa/i.test(g.subject)) {
          _grupoTesteJid = g.id;
          return _grupoTesteJid;
        }
      }
    }
  } catch (_) { /* segue pro próximo método */ }

  // 2) Consulta o link sem precisar entrar no grupo
  try {
    if (typeof conn?.groupGetInviteInfo === "function") {
      const meta = await conn.groupGetInviteInfo(GRUPO_TESTE_RAYSSA_CODIGO);
      if (meta?.id) {
        _grupoTesteJid = meta.id;
        return _grupoTesteJid;
      }
    }
  } catch (_) { /* segue pro próximo método */ }

  // 3) Último recurso: entra no grupo pelo link (só funciona se o bot
  //    ainda não tiver sido banido/removido e o link ainda for válido)
  try {
    if (typeof conn?.groupAcceptInvite === "function") {
      const jid = await conn.groupAcceptInvite(GRUPO_TESTE_RAYSSA_CODIGO);
      if (jid) {
        _grupoTesteJid = jid;
        return _grupoTesteJid;
      }
    }
  } catch (_) { /* esgotou as opções */ }

  return null;
}

export { getGrupoTesteRayssaJid };
