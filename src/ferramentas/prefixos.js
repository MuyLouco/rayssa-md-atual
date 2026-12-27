import { getGroupConfig, setGroupConfig } from "../banco/db.js";
import { config } from "./config.js";

// ════════════════════════════════════════════════════════ \\
//      RAYSSA MD — ferramentas/prefixos.js              \\
//   Sistema de multiprefixo por grupo                     \\
//                                                          \\
//   Armazenado em group_config:                           \\
//     - multiprefixo : "on" | "off"  (default off)        \\
//     - prefixos     : JSON array de prefixos             \\
// ════════════════════════════════════════════════════════ \\




const KEY_ATIVO = "multiprefixo";
const KEY_LISTA = "prefixos";
const MAX_LEN   = 3;

function isMultiprefixoAtivo(groupJid) {
  if (!groupJid) return false;
  return getGroupConfig(groupJid, KEY_ATIVO, "off") === "on";
}

function ativarMultiprefixo(groupJid) {
  setGroupConfig(groupJid, KEY_ATIVO, "on");
  // Garante pelo menos 1 prefixo (o padrão global) na lista
  const lista = getPrefixosGrupo(groupJid);
  if (lista.length === 0) {
    salvarLista(groupJid, [config.prefix || "!"]);
  }
}

function desativarMultiprefixo(groupJid) {
  setGroupConfig(groupJid, KEY_ATIVO, "off");
}

function getPrefixosGrupo(groupJid) {
  const raw = getGroupConfig(groupJid, KEY_LISTA, "");
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter((x) => typeof x === "string" && x.length > 0) : [];
  } catch {
    return [];
  }
}

function salvarLista(groupJid, lista) {
  setGroupConfig(groupJid, KEY_LISTA, JSON.stringify(lista));
}

function validarPrefixo(p) {
  if (!p || typeof p !== "string") return "prefixo inválido";
  if (p.length < 1 || p.length > MAX_LEN) return `prefixo deve ter de 1 a ${MAX_LEN} caracteres`;
  if (/\s/.test(p)) return "prefixo não pode conter espaços";
  return null;
}

function adicionarPrefixo(groupJid, prefixo) {
  const erro = validarPrefixo(prefixo);
  if (erro) return { ok: false, erro };
  const lista = getPrefixosGrupo(groupJid);
  if (lista.includes(prefixo)) return { ok: false, erro: "esse prefixo já existe" };
  lista.push(prefixo);
  salvarLista(groupJid, lista);
  return { ok: true, lista };
}

function removerPrefixo(groupJid, prefixo) {
  const erro = validarPrefixo(prefixo);
  if (erro) return { ok: false, erro };
  const lista = getPrefixosGrupo(groupJid);
  if (!lista.includes(prefixo)) return { ok: false, erro: "esse prefixo não está cadastrado" };
  if (lista.length <= 1) return { ok: false, erro: "não posso remover — precisa ter pelo menos 1 prefixo ativo" };
  const nova = lista.filter((p) => p !== prefixo);
  salvarLista(groupJid, nova);
  return { ok: true, lista: nova };
}

/**
 * Retorna a lista de prefixos VÁLIDOS para usar no contexto atual:
 *  - se eGrupo + multiprefixo ON: prefixos cadastrados no grupo
 *  - caso contrário: APENAS o prefixo padrão global
 */
function prefixosValidos(ctx) {
  const padrao = (ctx?.prefixo) || config.prefix || "!";
  if (ctx?.eGrupo && ctx?.from && isMultiprefixoAtivo(ctx.from)) {
    const lista = getPrefixosGrupo(ctx.from);
    if (lista.length > 0) return lista;
  }
  return [padrao];
}

export { isMultiprefixoAtivo, ativarMultiprefixo, desativarMultiprefixo, getPrefixosGrupo, adicionarPrefixo, removerPrefixo, validarPrefixo, prefixosValidos, MAX_LEN };
