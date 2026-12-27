import { db } from "../banco/db.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — sistemas/link_liberado.js               \\
//   Gerencia domínios/plataformas liberadas por grupo    \\
//   mesmo com antilink ativo.                            \\
// ════════════════════════════════════════════════════════ \\

db.exec(`
  CREATE TABLE IF NOT EXISTS link_liberado (
    group_jid TEXT NOT NULL,
    dominio   TEXT NOT NULL,
    added_at  INTEGER NOT NULL,
    PRIMARY KEY (group_jid, dominio)
  );
`);

const Q = {
  add:    db.prepare("INSERT OR IGNORE INTO link_liberado(group_jid, dominio, added_at) VALUES(?, ?, ?)"),
  remove: db.prepare("DELETE FROM link_liberado WHERE group_jid=? AND dominio=?"),
  list:   db.prepare("SELECT dominio FROM link_liberado WHERE group_jid=? ORDER BY dominio"),
  has:    db.prepare("SELECT 1 FROM link_liberado WHERE group_jid=? AND dominio=?"),
  clear:  db.prepare("DELETE FROM link_liberado WHERE group_jid=?"),
};

// Plataformas predefinidas que o adm pode liberar por apelido
export const PLATAFORMAS = {
  tiktok:    ["tiktok.com", "vm.tiktok.com", "vt.tiktok.com"],
  instagram: ["instagram.com", "www.instagram.com"],
  youtube:   ["youtube.com", "youtu.be", "www.youtube.com"],
  twitter:   ["twitter.com", "x.com", "t.co"],
  facebook:  ["facebook.com", "fb.watch", "www.facebook.com"],
  kwai:      ["kwai.com", "kw.ai"],
  pinterest: ["pinterest.com", "pin.it"],
  reddit:    ["reddit.com", "redd.it"],
  twitch:    ["twitch.tv", "www.twitch.tv"],
  spotify:   ["spotify.com", "open.spotify.com"],
};

// Lista pública dos apelidos disponíveis
export const PLATAFORMAS_LISTA = Object.keys(PLATAFORMAS);

const _now = () => Math.floor(Date.now() / 1000);

/**
 * Retorna os domínios do apelido ou o próprio texto (domínio personalizado).
 */
function _resolverDominios(entrada) {
  const k = entrada.toLowerCase().trim();
  if (PLATAFORMAS[k]) return { apelido: k, dominios: PLATAFORMAS[k] };
  // Domínio personalizado: limpa protocolo e barra
  const dom = k.replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/^www\./, "");
  if (!dom || dom.length < 3) return null;
  return { apelido: dom, dominios: [dom] };
}

/** Libera uma plataforma/domínio para o grupo. Retorna os domínios adicionados. */
function liberarLink(jid, entrada) {
  const r = _resolverDominios(entrada);
  if (!r) return null;
  for (const dom of r.dominios) Q.add.run(jid, dom, _now());
  return r;
}

/** Remove uma plataforma/domínio para o grupo. Retorna os domínios removidos. */
function bloquearLink(jid, entrada) {
  const r = _resolverDominios(entrada);
  if (!r) return null;
  for (const dom of r.dominios) Q.remove.run(jid, dom);
  return r;
}

/** Lista todos os domínios liberados no grupo. */
function listarLinksLiberados(jid) {
  return Q.list.all(jid).map(r => r.dominio);
}

/** Remove todos os links liberados do grupo. */
function limparLinksLiberados(jid) {
  Q.clear.run(jid);
}

/**
 * Verifica se a mensagem contém apenas links de domínios liberados.
 * Retorna true se o link deve ser IGNORADO pelo antilink (está liberado).
 */
function linkEstaLiberado(jid, texto) {
  const liberados = listarLinksLiberados(jid);
  if (liberados.length === 0) return false;

  // Extrai todas as URLs do texto
  const urlRegex = /(?:https?:\/\/|www\.)[^\s<>"']+/gi;
  const urls = texto.match(urlRegex);
  if (!urls || urls.length === 0) return false;

  // Todos os links do texto devem estar em domínios liberados
  return urls.every(url => {
    const host = url
      .replace(/^https?:\/\//, "")
      .replace(/^www\./, "")
      .split("/")[0]
      .split("?")[0]
      .toLowerCase();

    return liberados.some(dom => host === dom || host.endsWith("." + dom));
  });
}

export { liberarLink, bloquearLink, listarLinksLiberados, limparLinksLiberados, linkEstaLiberado };
