// ════════════════════════════════════════════════════════
//   RAYSSA MD — nucleo/connection.js
//   Gerenciador de conexão (Baileys / @systemzero/baileys).
//
//   Arquitetura (baseada na Rayssa nova, adaptada):
//     • um socket por processo (estado central em conexao/estado.js)
//     • uma única reconexão agendada por vez (sem sockets paralelos)
//     • backoff exponencial com teto
//     • sem backup/restauração de creds inválidas
//     • listeners registrados num só lugar (conexao/eventos.js)
// ════════════════════════════════════════════════════════

import pino from "pino";
import NodeCache from "node-cache";
import qrTerminal from "qrcode-terminal";
import __boom from "@hapi/boom";

import makeWASocket, {
  useMultiFileAuthState,
  fetchLatestBaileysVersion,
  getBestWaVersion,
  makeCacheableSignalKeyStore,
  DisconnectReason,
  Browsers,
  delay,
} from "../lib/baileys.js";

import { logger } from "../ferramentas/logger.js";
import { getGroupMeta } from "../ajudantes/group_meta_cache.js";
import { start as iniciarScheduler } from "../sistemas/scheduler.js";
import {
  clearScreen, showWelcomeScreen, showPairingInstructions, showQRInstructions,
  showSuccess, showError, showWarning, askQuestion, colors,
} from "./ui.js";
import { registrarEventos, registrarEventosPosAbertura } from "./conexao/eventos.js";
import { aplicarBranding } from "./conexao/branding.js";
import {
  SESSION_PATH, NOME_SESSAO, garantirPastaSessao, temSessao, quarentenarSessao,
} from "./conexao/sessao.js";
import { estado, setSocket, limparWatchdog, encerrarSocket } from "./conexao/estado.js";

const { Boom } = __boom;

const TETO_BACKOFF_MS = 300_000; // 5 min
const WATCHDOG_MS = 30_000;
const msgRetryCache = new NodeCache({ stdTTL: 300, useClones: false });
const logSilencioso = pino({ level: "silent" });

// ─── ESCOLHA DO MÉTODO ┣━━━━━━━━━━━━━━
// WA_METODO=qr | pairing  (+ WA_NUMERO quando pairing).
// Sem env, cai no menu interativo do terminal.

function metodoViaEnv() {
  const m = String(process.env.WA_METODO || "").trim().toLowerCase();
  return m === "qr" || m === "pairing" ? m : null;
}

async function escolherMetodo() {
  const viaEnv = metodoViaEnv();
  if (viaEnv) {
    estado.metodo = viaEnv;
    clearScreen();
    if (viaEnv === "pairing") showPairingInstructions();
    else showQRInstructions();
    showSuccess(`Método definido pelo .env (WA_METODO=${viaEnv}).`);
    return;
  }

  await showWelcomeScreen();

  for (;;) {
    const escolha = (await askQuestion("Digite sua escolha (1, 2 ou 3):"))?.trim();

    if (escolha === "1") {
      estado.metodo = "pairing";
      clearScreen();
      showPairingInstructions();
      showSuccess("Método selecionado: Código de Pareamento");
      return;
    }
    if (escolha === "2") {
      estado.metodo = "qr";
      clearScreen();
      showQRInstructions();
      showSuccess("Método selecionado: QR Code");
      return;
    }
    if (escolha === "3") {
      console.log(`\n${colors.brightYellow}👋 Até logo!${colors.reset}\n`);
      process.exit(0);
    }
    showError("Opção inválida! Digite 1, 2 ou 3.");
  }
}

// ─── VERSÃO DO WHATSAPP WEB ┣━━━━━━━━━━━━━━

async function obterVersao() {
  const fn = typeof getBestWaVersion === "function" ? getBestWaVersion : fetchLatestBaileysVersion;
  try {
    const { version, isLatest, source } = await fn();
    logger.info(
      `WhatsApp Web v${version.join(".")}${isLatest === false ? ` (fonte: ${source || "fallback"})` : ""}`,
    );
    return version;
  } catch (err) {
    logger.warn(`Falha ao consultar versão (${err?.message || err}). Usando padrão da lib.`);
    return undefined;
  }
}

// ─── RECONEXÃO ┣━━━━━━━━━━━━━━

/** Agenda no máximo uma reconexão. Chamadas concorrentes são ignoradas. */
function agendarReconexao(esperaMs, motivo) {
  if (estado.encerrando || estado.reconectando) return;
  estado.reconectando = true;

  const seg = Math.round(esperaMs / 1000);
  logger.conn(`Reconectando em ${seg}s${motivo ? ` | Motivo: ${motivo}` : ""}`);

  const timer = setTimeout(() => {
    estado.reconectando = false;
    createConnection().catch((err) => logger.error(`[CONN] Falha na reconexão: ${err?.message || err}`));
  }, esperaMs);
  timer.unref?.();
}

function proximoBackoff() {
  estado.tentativas = Math.min(estado.tentativas + 1, 8);
  return Math.min(2 ** estado.tentativas * 1000, TETO_BACKOFF_MS);
}

function encerrarSessaoInvalida(motivo) {
  const destino = quarentenarSessao();
  logger.error(`WhatsApp recusou a sessão (${motivo}). Reconexões interrompidas de propósito.`);
  showError(`Sessão inválida (${motivo}).`);
  if (destino) logger.warn(`Sessão movida para: ${destino}`);
  showWarning("Reinicie o bot e faça um novo pareamento (sessão nova).");
  estado.tentativas = 0;
}

// ─── CONEXÃO ┣━━━━━━━━━━━━━━

async function createConnection() {
  if (estado.encerrando) return null;
  garantirPastaSessao();
  limparWatchdog();
  encerrarSocket();

  if (!temSessao() && !estado.metodo) await escolherMetodo();

  const { state, saveCreds } = await useMultiFileAuthState(SESSION_PATH);
  const version = await obterVersao();

  logger.info(`Sessão em uso: ${NOME_SESSAO}`);

  let conn = null;
  const cachedGroupMetadata = async (jid) => {
    try { return conn ? await getGroupMeta(conn, jid) : undefined; }
    catch { return undefined; }
  };

  conn = makeWASocket({
    version,
    logger: logSilencioso,
    browser: Browsers.ubuntu("Chrome"),
    auth: {
      creds: state.creds,
      keys: makeCacheableSignalKeyStore(state.keys, logSilencioso),
    },
    msgRetryCounterCache: msgRetryCache,
    // Falso de propósito: forçar presença online permanente gera tráfego
    // constante e desnecessário para a plataforma.
    markOnlineOnConnect: false,
    syncFullHistory: false,
    getMessage: async () => undefined,
    cachedGroupMetadata,
    shouldIgnoreJid: (jid) => jid === "status@broadcast",
    generateHighQualityLinkPreview: false,
    linkPreviewImageThumbnailWidth: 192,
    keepAliveIntervalMs: 30_000,
    connectTimeoutMs: 30_000,
    defaultQueryTimeoutMs: 20_000,
    emitOwnEvents: true,
  });

  setSocket(aplicarBranding(conn));

  conn.ev.on("creds.update", saveCreds);
  registrarEventos(conn);

  // Pareamento por código: só quando ainda não há sessão registrada.
  if (estado.metodo === "pairing" && !conn.authState.creds.registered) {
    const bruto = process.env.WA_NUMERO?.trim()
      || await askQuestion("Digite o número do WhatsApp (ex: 5511999999999):");
    const numero = String(bruto || "").replace(/\D/g, "");

    if (numero.length < 10) {
      showError("Número inválido (use DDI+DDD+número, só dígitos).");
      agendarReconexao(3_000, "número inválido");
      return conn;
    }

    await delay(3000);
    try {
      const code = await conn.requestPairingCode(numero);
      const formatado = code?.match(/.{1,4}/g)?.join("-") || code;
      console.log(`\n${colors.brightCyan}${colors.bold}🔑 CÓDIGO DE PAREAMENTO: ${formatado}${colors.reset}\n`);
    } catch (err) {
      logger.error(`Falha ao gerar código de pareamento: ${err?.message || err}`);
      agendarReconexao(10_000, "erro no pareamento");
      return conn;
    }
  }

  conn.ev.on("connection.update", (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr && estado.metodo !== "pairing") {
      logger.info("QR Code gerado — escaneie com o WhatsApp.");
      qrTerminal.generate(qr, { small: true });
    }

    if (connection === "open") {
      if (estado.timerInvalidacao) clearTimeout(estado.timerInvalidacao);
      estado.timerInvalidacao = null;
      estado.tentativas = 0;
      estado.reconectando = false;
      logger.banner();
      logger.success("Conectado ao WhatsApp! Bot online.");
      logger.divider();

      registrarEventosPosAbertura(conn);

      try {
        iniciarScheduler(() => estado.socket);
        logger.info("[SCHED] Agendador iniciado (aniversários, foguinho, resumo, aluguel).");
      } catch (err) {
        logger.warn(`[SCHED] Falha ao iniciar agendador: ${err?.message || err}`);
      }
    }

    if (connection === "close") {
      limparWatchdog();

      const status = new Boom(lastDisconnect?.error)?.output?.statusCode ?? 0;
      const nome = Object.keys(DisconnectReason).find((k) => DisconnectReason[k] === status);
      const motivo = `${nome || "desconhecido"} (${status})`;
      logger.warn(`Conexão encerrada | ${motivo}`);

      // Stop/Restart do host não significa que as credenciais foram recusadas.
      if (estado.encerrando) {
        logger.info("[CONN] Encerramento solicitado pelo processo; sessão preservada.");
        return;
      }

      // Sessão recusada: NÃO reconectar (insistir é o que derruba o número).
      if ([401, 403, 440, DisconnectReason.loggedOut, DisconnectReason.forbidden,
        DisconnectReason.badSession, DisconnectReason.connectionReplaced,
        DisconnectReason.multideviceMismatch].includes(status)) {
        // A Waifly pode fechar o socket antes de entregar SIGTERM ao processo.
        // Aguarda alguns segundos para o handler de shutdown marcar estado.encerrando.
        if (estado.timerInvalidacao) clearTimeout(estado.timerInvalidacao);
        estado.timerInvalidacao = setTimeout(() => {
          estado.timerInvalidacao = null;
          if (estado.encerrando) {
            logger.info("[CONN] Stop/Restart detectado durante o fechamento; sessão preservada.");
            return;
          }
          encerrarSessaoInvalida(motivo);
        }, 5000);
        estado.timerInvalidacao.unref?.();
        return;
      }

      // Restart pedido pelo próprio WhatsApp (515) — normal após pareamento.
      if (status === DisconnectReason.restartRequired || status === 515) {
        estado.tentativas = 0;
        agendarReconexao(3_000, motivo);
        return;
      }

      // Rate limit: recuo longo antes de tentar de novo.
      if (status === 429 || status === 405) {
        agendarReconexao(60_000, motivo);
        return;
      }

      agendarReconexao(proximoBackoff(), motivo);
    }
  });

  // Watchdog: socket fechado sem disparar connection.update.
  estado.watchdog = setInterval(() => {
    if (conn.ws?.readyState === 3 /* CLOSED */) {
      limparWatchdog();
      logger.warn("Socket travado — forçando reconexão.");
      agendarReconexao(0, "watchdog");
    }
  }, WATCHDOG_MS);
  estado.watchdog.unref?.();

  return conn;
}

export { createConnection };
