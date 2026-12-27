// ════════════════════════════════════════════════════════
//   RAYSSA MD — sistemas/jogos.js
//   Sessões + convites de jogos.
//   Regras gerais:
//   • Uma sessão por (grupo, tipo).
//   • Inatividade de 5 min encerra automaticamente.
//   • Convites (Wordle / Mastermind / Simon): 1 min de janela.
//   • Convites Velha / Ligue4 / Campo Minado: sem prazo.
//   • Apenas participantes encerram (exceto Forca → só admin).
// ════════════════════════════════════════════════════════

const sessoes = new Map();              // `${gid}:${tipo}` → sess
const conviteIdx = new Map();           // `${gid}:${jidConvidado}` → { tipo, host, ts, expira, jids }
const INATIVIDADE_MS = 5 * 60 * 1000;

function chave(gid, tipo) { return `${gid}:${tipo}`; }

// Extrai apenas os dígitos do número, removendo @s.whatsapp.net, @lid, :device, etc.
// Isso evita falhas de comparação quando o WhatsApp entrega o mesmo usuário
// ora como JID normal, ora como @lid (modo LID).
export function numero(jid) {
  return String(jid || "").split("@")[0].split(":")[0].replace(/\D/g, "");
}

export function getSessao(gid, tipo) {
  const s = sessoes.get(chave(gid, tipo));
  if (!s) return null;
  if (Date.now() - s.ultimo > INATIVIDADE_MS) {
    sessoes.delete(chave(gid, tipo));
    return null;
  }
  return s;
}

export function setSessao(gid, tipo, sess) {
  sess.ultimo = Date.now();
  sessoes.set(chave(gid, tipo), sess);
  return sess;
}

export function delSessao(gid, tipo) {
  sessoes.delete(chave(gid, tipo));
  // limpa convites pendentes
  for (const [k, v] of conviteIdx) {
    if (k.startsWith(`${gid}:`) && v.tipo === tipo) conviteIdx.delete(k);
  }
}

export function tocar(sess) { sess.ultimo = Date.now(); }

export function listarTiposAtivos(gid) {
  const tipos = [];
  for (const [k, s] of sessoes) {
    if (!k.startsWith(`${gid}:`)) continue;
    if (Date.now() - s.ultimo > INATIVIDADE_MS) { sessoes.delete(k); continue; }
    tipos.push(s.tipo);
  }
  return tipos;
}

export function sessoesDoGrupo(gid) {
  const out = [];
  for (const [k, s] of sessoes) {
    if (!k.startsWith(`${gid}:`)) continue;
    if (Date.now() - s.ultimo > INATIVIDADE_MS) { sessoes.delete(k); continue; }
    out.push(s);
  }
  return out;
}

// ── Convites ─────────────────────────────────────────
export function criarConvite(gid, tipo, hostJid, convidadosJids, prazoMs = 60_000) {
  const expira = Date.now() + prazoMs;
  for (const j of convidadosJids) {
    conviteIdx.set(`${gid}:${numero(j)}`, { tipo, host: hostJid, ts: Date.now(), expira, jids: convidadosJids });
  }
  return { expira };
}

export function getConvite(gid, jid) {
  const k = `${gid}:${numero(jid)}`;
  const v = conviteIdx.get(k);
  if (!v) return null;
  if (Date.now() > v.expira) { conviteIdx.delete(k); return null; }
  return v;
}

export function consumirConvite(gid, jid) {
  const k = `${gid}:${numero(jid)}`;
  const v = getConvite(gid, jid);
  if (v) conviteIdx.delete(k);
  return v;
}

export function ehParticipante(sess, jid) {
  const n = numero(jid);
  return Array.isArray(sess?.jogadores) && sess.jogadores.some(j => numero(j.jid) === n || numero(j.num) === n);
}
