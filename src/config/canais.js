// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — config/canais.js                          \\
//   Canais oficiais (newsletter) com privilégios totais:   \\
//     • bypass do aluguel/VIP                              \\
//     • mensagens tratadas como dono/admin                 \\
//     • comandos de canal habilitados                      \\
// ════════════════════════════════════════════════════════ \\

// Convite oficial do canal Rayssa MD
export const CANAL_RAYSSA_INVITE   = "https://whatsapp.com/channel/0029VbCgMKaJf05bWO0Twd19";
export const CANAL_RAYSSA_CODIGO   = "0029VbCgMKaJf05bWO0Twd19";

// JIDs explicitamente autorizados (formato <numerico>@newsletter).
// Preencher dinamicamente quando descobrir o JID real.
const _CANAIS_JIDS = new Set([
  // exemplo: "12345678901234567@newsletter"
]);

// Política: TODO canal (@newsletter) é tratado como autorizado.
// O dono explicou que o bot só posta em canais onde ele é admin,
// e o canal alvo é o dele — então liberar todos é seguro e simples.
const AUTORIZAR_TODOS_CANAIS = true;

function isCanalAutorizado(jid) {
  if (!jid || typeof jid !== "string") return false;
  if (!jid.endsWith("@newsletter")) return false;
  if (AUTORIZAR_TODOS_CANAIS) return true;
  return _CANAIS_JIDS.has(jid);
}

function autorizarCanal(jid) {
  if (jid && jid.endsWith("@newsletter")) _CANAIS_JIDS.add(jid);
}

// Cache do JID resolvido do canal Rayssa
let _canalRayssaJid = null;
async function getCanalRayssaJid(conn) {
  if (_canalRayssaJid) return _canalRayssaJid;
  try {
    if (typeof conn?.newsletterMetadata === "function") {
      const meta = await conn.newsletterMetadata("invite", CANAL_RAYSSA_CODIGO);
      const jid  = meta?.id || meta?.jid || null;
      if (jid && jid.endsWith("@newsletter")) {
        _canalRayssaJid = jid;
        autorizarCanal(jid);
        return jid;
      }
    }
  } catch (_) { /* silencia — pode não estar inscrito ainda */ }
  return null;
}

export { isCanalAutorizado, autorizarCanal, getCanalRayssaJid };
