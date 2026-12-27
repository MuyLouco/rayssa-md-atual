// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — ajudantes/rayssa_ia.js                     \\
//   Controle global das IAs da Rayssa (rayssaia,           \\
//   rayssagp, rayssaiadono).                                 \\
// ════════════════════════════════════════════════════════ \\
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { dirname as __pathDirname } from "node:path";

const __filename = fileURLToPath(import.meta.url);
const __dirname  = __pathDirname(__filename);

const DATA_DIR  = path.join(__dirname, "../../dados");
const FILE_PATH = path.join(DATA_DIR, "rayssa_ia.json");

const DEFAULT = {
  global:   true,   // !rayssaia    — ativa/desativa a IA em tudo (até pra dono)
  soDono:   false,  // !rayssaiadono — se true, só o dono pode usar IA
  grupos:   {},     // !rayssagp    — override por grupo { "<jid>": true|false }
};

let _cache = null;

function carregar() {
  if (_cache) return _cache;
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    if (fs.existsSync(FILE_PATH)) {
      const raw = fs.readFileSync(FILE_PATH, "utf8");
      _cache = { ...DEFAULT, ...(JSON.parse(raw) || {}) };
      _cache.grupos = _cache.grupos || {};
    } else {
      _cache = { ...DEFAULT };
      salvarSync();
    }
  } catch {
    _cache = { ...DEFAULT };
  }
  return _cache;
}

function salvarSync() {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(FILE_PATH, JSON.stringify(_cache, null, 2), "utf8");
  } catch {}
}

export function getEstadoIA() {
  return { ...carregar(), grupos: { ...carregar().grupos } };
}

export function setIAGlobal(v) {
  const s = carregar();
  s.global = !!v;
  salvarSync();
  return s.global;
}

export function setIASoDono(v) {
  const s = carregar();
  s.soDono = !!v;
  salvarSync();
  return s.soDono;
}

export function setIAGrupo(jid, v) {
  const s = carregar();
  if (!jid) return null;
  if (v === null || v === undefined) {
    delete s.grupos[jid];
  } else {
    s.grupos[jid] = !!v;
  }
  salvarSync();
  return s.grupos[jid];
}

/**
 * iaLiberada(ctx) — true se as IAs podem responder pra esse ctx.
 * Regras:
 *   • soDono=true  → só dono usa IA
 *   • rayssagp override por grupo:
 *       - se grupo=true  → IA liberada nesse grupo (mesmo que global=off)
 *       - se grupo=false → IA bloqueada nesse grupo (mesmo que global=on)
 *   • sem override no grupo → segue o global
 *   • fora de grupo (PV/canal) → segue global (respeitando soDono)
 */
export function iaLiberada(ctx) {
  const s = carregar();
  if (s.soDono && !ctx?.eDono) return false;
  if (ctx?.eGrupo && ctx.jid && Object.prototype.hasOwnProperty.call(s.grupos, ctx.jid)) {
    return !!s.grupos[ctx.jid];
  }
  return !!s.global;
}

export function motivoBloqueio(ctx) {
  const s = carregar();
  if (s.soDono && !ctx?.eDono) return "restrita_ao_dono";
  if (ctx?.eGrupo && ctx.jid && s.grupos[ctx.jid] === false) return "desativada_grupo";
  if (!s.global) {
    if (ctx?.eGrupo && s.grupos[ctx.jid] === true) return null;
    return "desativada_global";
  }
  return null;
}
