import { config } from "../ferramentas/config.js";
import { isMultiprefixoAtivo, getPrefixosGrupo } from "../ferramentas/prefixos.js";
import * as handlerModule from "../comandos/handler.js";
import { NOVIDADE } from "./novidades.js";

// ════════════════════════════════════════════════════════
//   syncEngine.js  (v2 — fonte ÚNICA da verdade)
//
//   A IA lê daqui. NUNCA de texto hardcoded no prompt.
//   O que muda no bot, muda aqui automaticamente:
//     • prefixo global e por grupo (multiprefixo)
//     • lista de comandos + aliases + categorias
//     • permissões por comando
//     • menus disponíveis
//     • versão atual
//
//   Lê o estado VIVO do handler.js e config.js.
//   Se um cmd some do código → some daqui.
//   Se o prefixo muda no DB → a IA já sabe na próxima msg.
// ════════════════════════════════════════════════════════

function getHandler() { return handlerModule; }

function getComandosMap() {
  const h = getHandler();
  return h?.comandos || new Map();
}

// ── Prefixo real ┣━━━━━━━━━━━━━━
// Retorna o(s) prefixo(s) vigente(s) no contexto atual.
// Se groupJid for passado e multiprefixo estiver ativo, retorna
// a lista do grupo. Caso contrário, retorna o prefixo global do DB.
function getPrefixoAtual(groupJid) {
  try {
    
    if (groupJid) {
      try {
        
        if (isMultiprefixoAtivo(groupJid)) {
          const lista = getPrefixosGrupo(groupJid);
          if (lista.length > 0) return lista;
        }
      } catch { /* ignora se prefixos não disponível */ }
    }
    return [config.prefix || "!"];
  } catch {
    return ["!"];
  }
}

// ── Snapshot de comandos ┣━━━━━━━━━━━━━━
function snapshot() {
  const m = getComandosMap();
  const seen = new Set();
  const porCategoria = { geral: [], admin: [], dono: [] };

  for (const cmd of m.values()) {
    if (!cmd?.nome) continue;
    if (seen.has(cmd.nome)) continue;
    seen.add(cmd.nome);
    const cat = cmd.categoria || "geral";
    (porCategoria[cat] || (porCategoria[cat] = [])).push({
      nome:       cmd.nome,
      aliases:    Array.isArray(cmd.aliases) ? cmd.aliases : [],
      categoria:  cat,
      semPrefixo: !!cmd.semPrefixo,
      descricao:  cmd.descricao || cmd.desc || "",
    });
  }

  let versao = "?";
  try { versao = NOVIDADE.versao; } catch {}

  return { versao, total: seen.size, porCategoria };
}

function existeComando(nome) {
  if (!nome) return false;
  return getComandosMap().has(String(nome).toLowerCase());
}

function resolveComando(nome) {
  if (!nome) return null;
  return getComandosMap().get(String(nome).toLowerCase()) || null;
}

// ── listaParaIA: tudo que a IA precisa saber, dinâmico ───
// groupJid opcional: se passado, usa o prefixo correto do grupo.
function listaParaIA(groupJid) {
  const s = snapshot();
  const prefixos = getPrefixoAtual(groupJid);
  const p = prefixos[0]; // prefixo principal

  const fmt = (arr) =>
    arr
      .sort((a, b) => a.nome.localeCompare(b.nome))
      .map(c => {
        const cmd = c.semPrefixo ? c.nome : `${p}${c.nome}`;
        const als = c.aliases.length
          ? ` (aliases: ${c.aliases.map(a => c.semPrefixo ? a : `${p}${a}`).join(", ")})`
          : "";
        return `${cmd}${als}`;
      })
      .join(", ");

  const linhas = [
    `Versão atual do bot: ${s.versao}.`,
    `Prefixo principal: "${p}". ${prefixos.length > 1 ? `Prefixos alternativos neste grupo: ${prefixos.slice(1).join(", ")}.` : ""}`,
    ``,
    `Comandos GERAIS (${s.porCategoria.geral.length}):`,
    fmt(s.porCategoria.geral),
    ``,
    `Comandos ADMIN (${s.porCategoria.admin.length}):`,
    fmt(s.porCategoria.admin),
    ``,
    `Comandos DONO (${s.porCategoria.dono.length}):`,
    fmt(s.porCategoria.dono),
    ``,
    `Menus de ajuda: ${p}menu (geral), ${p}menugeral, ${p}menuadm, ${p}menudownloads.`,
    `NUNCA invente comandos fora dessa lista. NUNCA use prefixo diferente de "${p}" neste contexto.`,
    `Ao citar um comando, sempre escreva com o prefixo: *${p}menu*, *${p}ban*, etc.`,
  ];

  return linhas.join("\n");
}

export { snapshot, existeComando, resolveComando, listaParaIA, getComandosMap, getPrefixoAtual };
