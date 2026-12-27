
// ════════════════════════════════════════════════════════
//   RAYSSA MD — ferramentas/logger.js
// ════════════════════════════════════════════════════════

const c = {
  reset:         "\x1b[0m",
  bold:          "\x1b[1m",
  dim:           "\x1b[2m",
  green:         "\x1b[32m",
  brightGreen:   "\x1b[92m",
  yellow:        "\x1b[33m",
  brightYellow:  "\x1b[93m",
  red:           "\x1b[31m",
  brightRed:     "\x1b[91m",
  cyan:          "\x1b[36m",
  brightCyan:    "\x1b[96m",
  blue:          "\x1b[34m",
  brightBlue:    "\x1b[94m",
  magenta:       "\x1b[35m",
  brightMagenta: "\x1b[95m",
  gray:          "\x1b[90m",
  white:         "\x1b[37m",
  brightWhite:   "\x1b[97m",
};

function ts() {
  return new Date().toLocaleTimeString("pt-BR", {
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
}

function tag(label, color, icon = "") {
  const ic = icon ? `${icon} ` : "";
  return `${c.gray}[${ts()}]${c.reset} ${color}${c.bold}${ic}${label.padEnd(5)}${c.reset} ${c.gray}│${c.reset}`;
}

// ─── BANNER (compacto p/ caber no painel mobile) ┣━━━━━━━━━━━━━━
const P  = "\x1b[95m" + c.bold;
const GR = c.gray;
const W  = c.brightWhite + c.bold;
const Y  = c.brightYellow + c.bold;
const R  = c.reset;

const BANNER = `
${P}╔════════════════════════════════╗${R}
${P}║${R}  ${Y}🩷 Ray MD${R} ${W}v3.5${R} ${GR}· Baileys + SQLite${R}  ${P}║${R}
${P}║${R}    ${GR}© Muylouco Labs · use !menu${R}     ${P}║${R}
${P}╰› ${R}
`;

// ─── CAIXA DE COMANDO ┣━━━━━━━━━━━━━━
function caixaCmd({ cmd, nome, numero }) {
  const linhas = [
    `cmd:    !${cmd || "?"}`,
    nome   ? `nome:   ${nome}`   : null,
    numero ? `número: ${numero}` : null,
  ].filter(Boolean);

  const largura = Math.max(30, ...linhas.map(l => l.length)) + 2;
  const top    = `${c.brightMagenta}┌─ CMD ${"─".repeat(largura - 6)}┐${c.reset}`;
  const bottom = `${c.brightMagenta}└${"─".repeat(largura)}┘${c.reset}`;
  const meio   = linhas.map(l =>
    `${c.brightMagenta}│${c.reset} ${c.brightWhite}${l}${c.reset}${" ".repeat(largura - l.length - 1)}${c.brightMagenta}│${c.reset}`
  );
  return [top, ...meio, bottom].join("\n");
}

const logger = {
  info(msg)    { console.log(`${tag("INFO",  c.brightCyan,    "ℹ")} ${msg}`); },
  success(msg) { console.log(`${tag("OK",    c.brightGreen,   "✔")} ${c.brightGreen}${msg}${c.reset}`); },
  warn(msg)    { console.log(`${tag("AVISO", c.brightYellow,  "⚠")} ${c.brightYellow}${msg}${c.reset}`); },
  error(msg)   { console.log(`${tag("ERRO",  c.brightRed,     "✖")} ${c.brightRed}${msg}${c.reset}`); },
  conn(msg)    { console.log(`${tag("CONN",  c.brightBlue,    "⇄")} ${msg}`); },
  cmd(name, numero, nomeUser) {
    console.log(`${tag("CMD", c.brightMagenta, "➤")}`);
    console.log(caixaCmd({ cmd: name, nome: nomeUser, numero }));
  },
  db(msg)      { console.log(`${tag("DB",    c.yellow,        "▣")} ${c.yellow}${msg}${c.reset}`); },
  flood(num)   { console.log(`${tag("FLOOD", c.brightRed,     "⚑")} ${c.brightRed}flood detectado: ${num}${c.reset}`); },
  divider()    { console.log(`${c.gray}${"─".repeat(62)}${c.reset}`); },
  banner()     { console.log(BANNER); },
};

export { logger };
