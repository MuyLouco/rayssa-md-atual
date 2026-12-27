// ════════════════════════════════════════════════════════
//   RAYSSA MD — nucleo/conexao/estado.js
//   Estado único da conexão. Existe para que nenhum outro
//   módulo precise criar variáveis globais próprias de
//   socket/reconexão (era isso que permitia dois sockets
//   vivos ao mesmo tempo na versão antiga).
// ════════════════════════════════════════════════════════

const estado = {
  socket: null,        // socket ativo (um por processo)
  reconectando: false, // trava de reconexão
  tentativas: 0,       // contador de backoff
  watchdog: null,      // interval do watchdog
  metodo: null,        // "qr" | "pairing"
  encerrando: false,   // encerramento solicitado pelo processo/host
  timerInvalidacao: null, // atraso para distinguir logout real de Stop/Restart do host
};

function setSocket(sock) {
  estado.socket = sock;
  // global.conn é usado por comandos antigos; mantido como leitura,
  // mas a fonte da verdade é este módulo.
  global.conn = sock;
}

function getSocket() {
  return estado.socket;
}

function limparWatchdog() {
  if (estado.watchdog) {
    clearInterval(estado.watchdog);
    estado.watchdog = null;
  }
}

function encerrarSocket(motivo = "substituindo socket") {
  const sock = estado.socket;
  if (!sock) return;
  try { sock.ev.removeAllListeners(); } catch { /* ignora */ }
  try { sock.end(new Error(motivo)); } catch { /* ignora */ }
  estado.socket = null;
  global.conn = null;
}

export { estado, setSocket, getSocket, limparWatchdog, encerrarSocket };
