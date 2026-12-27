
/**
 * ════════════════════════════════════════════════════════
 *   RAYSSA MD — silenciar_libsignal.js
 *   Filtra logs ruidosos da libsignal (dentro do Baileys)
 *   que usam console.log/console.warn diretamente e
 *   ignoram o logger pino configurado.
 *   Ex.: "Closing session: SessionEntry { ... }"
 * ════════════════════════════════════════════════════════
 */

const PADROES_RUIDO = [
  "Closing session:",
  "Closing open session",
  "SessionEntry {",
  "Removing PreKey",
  "Repairing contact",
  "session error: Error: Bad MAC",
];

function ehRuido(args) {
  for (const a of args) {
    if (typeof a === "string") {
      for (const p of PADROES_RUIDO) {
        if (a.includes(p)) return true;
      }
    }
  }
  return false;
}

function aplicarFiltro() {
  const origLog  = console.log.bind(console);
  const origWarn = console.warn.bind(console);
  const origInfo = console.info.bind(console);

  console.log  = (...args) => { if (!ehRuido(args)) origLog(...args); };
  console.warn = (...args) => { if (!ehRuido(args)) origWarn(...args); };
  console.info = (...args) => { if (!ehRuido(args)) origInfo(...args); };
}

export { aplicarFiltro };
