import { logger } from "../ferramentas/logger.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — sistemas/cloudpaniel.js  (REMOVIDO)
//   CloudPaniel foi removido deste bot.
//   Este stub existe apenas para evitar crashes em imports legados.
// ════════════════════════════════════════════════════════



async function request()          { throw new Error("CloudPaniel removido."); }
function buildUrl()               { return ""; }
function appendQuery(path)        { try { return new URL(path); } catch { return { toString: () => path }; } }
function getToken()               { return ""; }
async function health()           { return { status: 0, ok: false, data: { error: "CloudPaniel removido." } }; }
async function verificarConexao() {
  logger.info("[CloudPaniel] Integração desativada — CloudPaniel foi removido deste bot.");
}

export { request, buildUrl, appendQuery, getToken, health, verificarConexao };
