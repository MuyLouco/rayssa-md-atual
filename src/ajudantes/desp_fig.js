import { fileURLToPath } from "node:url";
import { dirname as __pathDirname } from "node:path";
const __filename = fileURLToPath(import.meta.url);
const __dirname = __pathDirname(__filename);
import fs from "node:fs";
import path from "node:path";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — ajudantes/desp_fig.js                     \\
//   Armazena/recupera a figurinha de despedida por grupo   \\
//   (usada pelo cmd figdespedida + despedida3).            \\
// ════════════════════════════════════════════════════════ \\




const DIR = path.join(__dirname, "../../dados/figdespedida");

function _ensure() {
  if (!fs.existsSync(DIR)) fs.mkdirSync(DIR, { recursive: true });
}
function _file(jid) {
  _ensure();
  return path.join(DIR, String(jid).replace(/[^a-zA-Z0-9]/g, "_") + ".webp");
}

function salvarFig(jid, buf) {
  try { fs.writeFileSync(_file(jid), buf); return true; } catch { return false; }
}
function getFig(jid) {
  try { const f = _file(jid); return fs.existsSync(f) ? fs.readFileSync(f) : null; } catch { return null; }
}
function temFig(jid) {
  try { return fs.existsSync(_file(jid)); } catch { return false; }
}
function removerFig(jid) {
  try { fs.unlinkSync(_file(jid)); } catch {}
}

export { salvarFig, getFig, temFig, removerFig };
