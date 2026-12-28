import "dotenv/config";
import dotenv from "dotenv";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { randomBytes } from "node:crypto";

import { createConnection } from "./nucleo/connection.js";
import { iniciarTestHtmlServer } from "./nucleo/testhtml_server.js";
import { carregarComandos } from "./comandos/handler.js";
import { db } from "./banco/db.js";
import { logger } from "./ferramentas/logger.js";
import { iniciarRayssaBridge } from "./nucleo/rayssa_bridge.js";
import { estado, limparWatchdog } from "./nucleo/conexao/estado.js";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_DIR = path.resolve(ROOT, "../rayssa-bridge");
const BACKEND_FILE = path.join(BACKEND_DIR, "src/server.js");

// A API e o bot rodam no mesmo processo de inicialização. Se não houver
// segredo configurado, gere um segredo efêmero compartilhado pelos dois.
// Isso evita derrubar o bot por ausência de .env após deploy limpo.
if (!process.env.BOT_API_KEY) {
  process.env.BOT_API_KEY = randomBytes(32).toString("hex");
  logger.info("[BRIDGE] Chave interna de conexão gerada para esta execução.");
}

// Carrega as configurações do backend sem sobrescrever
// variáveis que já foram carregadas pelo projeto principal.
dotenv.config({
  path: path.join(BACKEND_DIR, ".env")
});

// A Waifly usa Pterodactyl/Wings: SERVER_PORT indica a alocação principal.
// Resolve uma única porta válida, compartilhada pelo backend e pelo WebSocket interno.
const apiPort = [process.env.SERVER_PORT, process.env.PORT, process.env.RAYSSA_SITE_PORT, '25183']
  .map(value => Number(value))
  .find(value => Number.isInteger(value) && value > 0 && value <= 65535);
process.env.PORT = String(apiPort);

// Neste modo o backend é iniciado pelo próprio bot. Uma configuração legada
// que aponte para a API pública deve usar a conexão local, sem depender do DNS.
const configuredBridgeUrl = String(process.env.BRIDGE_URL || '').trim().replace(/\/+$/, '');
if (!configuredBridgeUrl || configuredBridgeUrl === 'wss://api.rayssamd.shop' || configuredBridgeUrl === 'ws://api.rayssamd.shop' || /^wss?:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?$/i.test(configuredBridgeUrl)) {
  process.env.BRIDGE_URL = `ws://127.0.0.1:${apiPort}`;
}

let rayssaBridge = null;
let backend = null;
let encerrando = false;

process.on("unhandledRejection", motivo => {
  logger.error(`Promise não tratada: ${motivo?.message || motivo}`);
});

process.on("uncaughtException", err => {
  logger.error(`Exceção não capturada: ${err?.stack || err?.message || err}`);
});

function iniciarBackend() {
  backend = spawn(process.execPath, [BACKEND_FILE], {
    cwd: BACKEND_DIR,
    env: {
      ...process.env,
      PORT: String(apiPort)
    },
    stdio: ["ignore", "inherit", "inherit"]
  });

  backend.on("error", err => {
    logger.error(`[BACKEND] Falha ao iniciar: ${err.message}`);
  });

  backend.on("exit", (code, signal) => {
    logger.error(`[BACKEND] Encerrado: código=${code}, sinal=${signal}`);
    backend = null;
  });

  logger.info(`[BACKEND] Inicialização solicitada na porta ${apiPort}.`);
}

function encerrar(sinal) {
  if (encerrando) return;
  encerrando = true;

  logger.warn(`Encerrando (${sinal})...`);
  // O fechamento do socket durante Stop/Restart da hospedagem é intencional.
  // Marca isso antes de chamar end(), para o evento "close" não invalidar a sessão.
  estado.encerrando = true;
  estado.reconectando = false;
  if (estado.timerInvalidacao) clearTimeout(estado.timerInvalidacao);
  estado.timerInvalidacao = null;
  limparWatchdog();

  try {
    rayssaBridge?.stop?.();
  } catch {}

  try {
    backend?.kill("SIGTERM");
  } catch {}

  try {
    global.conn?.end?.(new Error(sinal));
  } catch {}

  try {
    db.close();
  } catch {}

  process.exit(0);
}

process.on("SIGINT", () => encerrar("SIGINT"));
process.on("SIGTERM", () => encerrar("SIGTERM"));

async function main() {
  if (process.env.TESTHTML_PUBLIC_URL) {
    iniciarTestHtmlServer(process.env.TESTHTML_PUBLIC_URL);
  }

  iniciarBackend();

  await carregarComandos();
  await createConnection();

  rayssaBridge = iniciarRayssaBridge();

  logger.info("[BOOT] Rayssa inicializada.");
}

main().catch(err => {
  logger.error(`[BOOT] Falha ao iniciar: ${err?.stack || err?.message || err}`);
  encerrar("BOOT_ERROR");
});