import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { db } from "../../../banco/db.js";
import { topo, base, L, H, SEP, FOOTER } from "../../../ajudantes/visual.js";


// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/atividade/rankcmd.js
//   Visual System v5.0 (WA-safe)
// ════════════════════════════════════════════════════════




db.exec(`
  CREATE TABLE IF NOT EXISTS cmd_usage (
    cmd TEXT PRIMARY KEY,
    total INTEGER NOT NULL DEFAULT 0
  );
`);

const _inc   = db.prepare(`INSERT INTO cmd_usage(cmd, total) VALUES(?, 1) ON CONFLICT(cmd) DO UPDATE SET total = total + 1`);
const _top   = db.prepare(`SELECT cmd, total FROM cmd_usage ORDER BY total DESC LIMIT ?`);
const _total = db.prepare(`SELECT SUM(total) AS t FROM cmd_usage`);

function registrarUsoCmd(cmd) {
  if (!cmd) return;
  try { _inc.run(String(cmd).toLowerCase()); } catch {}
}
function topCmds(n = 5) { return _top.all(n); }
function totalUsos()    { return _total.get()?.t || 0; }

export default {
  nome: "rankcmd",
  aliases: ["topcmd", "cmdrank"],
  executar: async (ctx) => {
    const top = topCmds(5);
    if (!top.length) return ctx.reply(__rmd_wrap("📋 Nenhum comando foi usado ainda."));
    const linhas = top.map((r, i) => `${i + 1}. *${ctx.prefixo}${r.cmd}*: *${r.total} usos*`);
    return ctx.reply(__rmd_wrap(`𑁍༺ 🏆 *RANKING DE COMANDOS* ༻𑁍\n\n${linhas.join("\n")}`));
  },
  registrarUsoCmd,
};
