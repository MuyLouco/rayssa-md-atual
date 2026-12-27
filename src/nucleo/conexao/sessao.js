// ════════════════════════════════════════════════════════
//   RAYSSA MD — nucleo/conexao/sessao.js
//   Sessão/credenciais. Uma pasta por instância, escolhida
//   por env (WA_SESSAO). Não existe mais backup/restauração
//   automática de creds.json: reinjetar credenciais que o
//   WhatsApp já invalidou é justamente o que gerava loop de
//   401/403 e derrubava o número.
// ════════════════════════════════════════════════════════

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Raiz do projeto resolvida a partir deste arquivo (não do cwd) — o bot
// pode ser iniciado de qualquer diretório pela host.
const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");

// Cada instância tem a sua pasta de sessão. Rodar dois números na mesma
// pasta faz os dois compartilharem credenciais — nunca faça isso.
const NOME_SESSAO = (process.env.WA_SESSAO || "principal").replace(/[^\w.-]/g, "_");
const SESSION_PATH = path.join(RAIZ, "dados", "sessoes", NOME_SESSAO);
const CREDS_PATH = path.join(SESSION_PATH, "creds.json");

function garantirPastaSessao() {
  fs.mkdirSync(SESSION_PATH, { recursive: true });
  return SESSION_PATH;
}

function temSessao() {
  return fs.existsSync(CREDS_PATH);
}

/**
 * Move a sessão para quarentena quando o WhatsApp a recusa (401/403/
 * loggedOut/badSession). Assim o próximo start começa limpo em vez de
 * insistir com credenciais inválidas.
 */
function quarentenarSessao() {
  try {
    if (!fs.existsSync(SESSION_PATH)) return null;
    const destino = `${SESSION_PATH}.invalida-${Date.now()}`;
    fs.renameSync(SESSION_PATH, destino);
    return destino;
  } catch {
    return null;
  }
}

export { SESSION_PATH, NOME_SESSAO, garantirPastaSessao, temSessao, quarentenarSessao };
