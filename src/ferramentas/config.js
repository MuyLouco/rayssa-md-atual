import { getConfig, setConfig } from "../banco/db.js";

// ════════════════════════════════════════════════════════ \\
//              RAYSSA MD — utils/config.js               \\
//   Proxy sobre SQLite — lê/escreve config ao vivo        \\
// ════════════════════════════════════════════════════════ \\



const config = {
  // Prefixo dos comandos
  get prefix()      { return getConfig("prefix",      "!"); },
  set prefix(v)     { setConfig("prefix",      v); },

  // Anti-flood
  get floodMax()    { return parseInt(getConfig("flood_max",   "5")); },
  set floodMax(v)   { setConfig("flood_max",   String(v)); },

  get floodTempo()  { return parseInt(getConfig("flood_tempo", "5000")); },
  set floodTempo(v) { setConfig("flood_tempo", String(v)); },

  // Warns
  get warnMax()     { return parseInt(getConfig("warn_max",    "3")); },
  set warnMax(v)    { setConfig("warn_max",    String(v)); },
};

export { config };
