import readline from "node:readline";
import __pkg2 from "node:child_process";
const { exec } = __pkg2;
import util from "node:util";

/**
 * RAYSSA MD — nucleo/ui.js
 * Interface visual do terminal — Visual System v5.0
 */



const execP     = util.promisify(exec);

const c = {
  reset:         "\x1b[0m",
  bold:          "\x1b[1m",
  dim:           "\x1b[2m",
  green:         "\x1b[32m",
  brightGreen:   "\x1b[92m",
  blue:          "\x1b[34m",
  brightBlue:    "\x1b[94m",
  cyan:          "\x1b[36m",
  brightCyan:    "\x1b[96m",
  yellow:        "\x1b[33m",
  brightYellow:  "\x1b[93m",
  red:           "\x1b[31m",
  brightRed:     "\x1b[91m",
  magenta:       "\x1b[35m",
  brightMagenta: "\x1b[95m",
  white:         "\x1b[37m",
  brightWhite:   "\x1b[97m",
  gray:          "\x1b[90m",
};

const sym = {
  check:   "✓",
  cross:   "✗",
  warning: "⚠",
  arrow:   "›",
  bullet:  "◈",
  dot:     "·",
  avocado: "🩷",
};

function clearScreen() {
  process.stdout.write("\x1Bc");
}

// ─── BANNER (compacto) ┣━━━━━━━━━━━━━━
function showBanner() {
  const P  = c.brightMagenta + c.bold;
  const W  = c.brightWhite + c.bold;
  const GR = c.gray;
  const Y  = c.brightYellow + c.bold;
  const R  = c.reset;
  const D  = c.dim;

  console.log(`
${P}╔════════════════════════════════╗${R}
${P}║${R}  ${Y}🩷 Ray MD${R} ${W}v3.5${R} ${GR}· Baileys + SQLite${R}  ${P}║${R}
${P}║${R}    ${D}© Muylouco Labs · use !menu${R}     ${P}║${R}
${P}╰› ${R}
`);
}

async function showSystemInfo() {
  const G  = c.brightGreen;
  const B  = c.brightBlue + c.bold;
  const W  = c.brightWhite;
  const GR = c.gray;
  const R  = c.reset;

  console.log(`${B}❖━━━『 📊 SISTEMA 』━━━❖${R}`);
  console.log(`${GR}${"─".repeat(40)}${R}\n`);

  console.log(`  ${G}${sym.check}${R} Node.js : ${W}${process.version}${R}`);

  try {
    const { stdout } = await execP("npm --version");
    console.log(`  ${G}${sym.check}${R} npm     : ${W}v${stdout.trim()}${R}`);
  } catch {
    console.log(`  ${c.red}${sym.cross}${R} npm     : ${c.red}não encontrado${R}`);
  }

  try {
    await import("@systemzero/baileys");
    console.log(`  ${G}${sym.check}${R} Baileys : ${W}instalado ✅${R}`);
  } catch {
    console.log(`  ${c.red}${sym.cross}${R} Baileys : ${c.red}não instalado — execute npm install${R}`);
  }

  console.log();
}

function showMenu() {
  const B  = c.brightCyan + c.bold;
  const W  = c.brightWhite;
  const G  = c.brightGreen;
  const BL = c.brightBlue;
  const GR = c.gray;
  const R  = c.reset;
  const RD = c.red;

  console.log(`${B}❖━━━『 🔌 MÉTODO DE CONEXÃO 』━━━❖${R}`);
  console.log(`${GR}${"─".repeat(40)}${R}\n`);
  console.log(`  ${W}1.${R} ${BL}📱 Código de Pareamento${R}`);
  console.log(`     ${GR}${sym.bullet} Conecte sem escanear QR — código de 8 dígitos${R}\n`);
  console.log(`  ${W}2.${R} ${G}📷 QR Code${R}`);
  console.log(`     ${GR}${sym.bullet} Método tradicional — escaneie com o WhatsApp${R}\n`);
  console.log(`  ${W}3.${R} ${RD}🚪 Sair${R}\n`);
}

function showPairingInstructions() {
  const B  = c.brightBlue + c.bold;
  const C  = c.cyan;
  const W  = c.brightWhite;
  const GR = c.gray;
  const R  = c.reset;

  console.log(`\n${B}❖━━━『 📱 CÓDIGO DE PAREAMENTO 』━━━❖${R}`);
  console.log(`${GR}${"─".repeat(40)}${R}\n`);
  console.log(`  ${W}1.${R} Abra o WhatsApp que será o bot`);
  console.log(`  ${W}2.${R} Vá em ${C}Configurações → Aparelhos conectados${R}`);
  console.log(`  ${W}3.${R} Toque em ${C}Conectar um aparelho${R}`);
  console.log(`  ${W}4.${R} Toque em ${C}Conectar com número de telefone${R}`);
  console.log(`  ${W}5.${R} Digite o código de 8 dígitos exibido aqui\n`);
}

function showQRInstructions() {
  const G  = c.brightGreen + c.bold;
  const C  = c.cyan;
  const W  = c.brightWhite;
  const GR = c.gray;
  const R  = c.reset;

  console.log(`\n${G}❖━━━『 📷 QR CODE 』━━━❖${R}`);
  console.log(`${GR}${"─".repeat(40)}${R}\n`);
  console.log(`  ${W}1.${R} Abra o WhatsApp que será o bot`);
  console.log(`  ${W}2.${R} Vá em ${C}Configurações → Aparelhos conectados${R}`);
  console.log(`  ${W}3.${R} Toque em ${C}Conectar um aparelho${R}`);
  console.log(`  ${W}4.${R} Aponte a câmera para o QR Code abaixo\n`);
}

// ── stdin persistente ┣━━━━━━━━━━━━━━
// IMPORTANTE: alguns painéis (CloudPanel, PM2, Docker exec, etc.) entregam
// o texto digitado no campo de "stdin" como um único write no stream,
// às vezes sem terminador de linha, ou entregam em pedaços (chunks).
// Recriar um readline.Interface a cada pergunta (fechando o anterior)
// pode perder esses bytes — o processo fica "preso" sem nunca reconhecer
// a resposta, mesmo que o texto apareça no log do painel.
// Por isso usamos UM único leitor de stdin para todo o processo,
// que nunca é fechado, e tratamos qualquer chunk não vazio como resposta
// (com fallback por linha quando há \n, e por timeout de inatividade
// quando o painel manda o texto sem newline).
let _stdinBuffer = "";
let _stdinQueue  = [];
let _stdinListenerSetup = false;

function _limparTexto(txt) {
  // Remove caracteres de controle/ANSI que alguns painéis ecoam de volta,
  // mantém apenas texto visível.
  return String(txt ?? "")
    .replace(/\x1b\[[0-9;]*[a-zA-Z]/g, "")
    .replace(/[\r\n]+/g, "\n")
    .trim();
}

function _setupStdinListener() {
  if (_stdinListenerSetup) return;
  _stdinListenerSetup = true;

  try { process.stdin.setEncoding("utf8"); } catch (_) {}
  if (typeof process.stdin.resume === "function") process.stdin.resume();

  let _idleTimer = null;

  const _flush = () => {
    const limpo = _limparTexto(_stdinBuffer);
    _stdinBuffer = "";
    if (!limpo) return;
    if (_stdinQueue.length) {
      const resolve = _stdinQueue.shift();
      resolve(limpo);
    }
  };

  process.stdin.on("data", (chunk) => {
    _stdinBuffer += chunk.toString("utf8");

    // Se já tem uma linha completa, resolve na hora por linha.
    if (_stdinBuffer.includes("\n")) {
      const partes = _stdinBuffer.split("\n");
      _stdinBuffer = partes.pop(); // resto fica no buffer
      for (const linha of partes) {
        const limpo = _limparTexto(linha);
        if (limpo && _stdinQueue.length) {
          const resolve = _stdinQueue.shift();
          resolve(limpo);
        }
      }
      return;
    }

    // Sem newline: alguns painéis mandam o texto puro, sem \n.
    // Espera um curto intervalo de inatividade (debounce) e resolve
    // com o que tiver no buffer mesmo assim.
    if (_idleTimer) clearTimeout(_idleTimer);
    _idleTimer = setTimeout(_flush, 150);
  });

  process.stdin.on("error", (e) => {
    logSafe(`[STDIN] erro no stream: ${e?.message || e}`);
  });
}

function logSafe(msg) {
  try { console.log(msg); } catch (_) {}
}

function askQuestion(prompt) {
  _setupStdinListener();
  console.log(`${c.brightCyan}${sym.arrow}${c.reset} ${prompt} `);
  return new Promise((resolve) => {
    _stdinQueue.push(resolve);
  });
}

function showLoading(message) {
  const frames = ["⠋","⠙","⠹","⠸","⠼","⠴","⠦","⠧","⠇","⠏"];
  let i = 0;
  process.stdout.write(`\n${c.brightGreen}${frames[0]}${c.reset} ${message}`);
  return setInterval(() => {
    i = (i + 1) % frames.length;
    process.stdout.write(`\r${c.brightGreen}${frames[i]}${c.reset} ${message}`);
  }, 80);
}

function stopLoading(interval, msg = "") {
  clearInterval(interval);
  process.stdout.write("\r\x1b[K");
  if (msg) console.log(`${c.green}${sym.check}${c.reset} ${msg}`);
}

function showSuccess(message) {
  console.log(`\n${c.brightGreen}${sym.check}${c.reset} ${c.brightGreen}${message}${c.reset}\n`);
}

function showError(message) {
  console.log(`\n${c.red}${sym.cross}${c.reset} ${c.brightRed}${message}${c.reset}\n`);
}

function showWarning(message) {
  console.log(`\n${c.yellow}${sym.warning}${c.reset} ${c.brightYellow}${message}${c.reset}\n`);
}

async function showWelcomeScreen() {
  clearScreen();
  showBanner();
  await showSystemInfo();
  showMenu();
}

export { clearScreen, showBanner, showSystemInfo, showMenu, showWelcomeScreen, showPairingInstructions, showQRInstructions, askQuestion, showLoading, stopLoading, showSuccess, showError, showWarning, c as colors, sym as symbols };
