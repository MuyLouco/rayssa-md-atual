import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { setIndivSeg, getIndivSeg, getLimitesAntispam, isAntispamAtivo } from "../../sistemas/antispam.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/dono/addtempspami.js              \\
//   Define o tempo INDIVIDUAL do antispam (por usuário).   \\
// ════════════════════════════════════════════════════════ \\

function _parseSeg(txt) {
  const raw = String(txt || "").trim().toLowerCase();
  const m = raw.match(/^(\d+)\s*(s|seg|segundos?)?$/);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  return Number.isFinite(n) ? n : null;
}

export default {
  nome: "addtempspami",
  aliases: ["settempspami", "tempspamind", "tempspamindividual"],
  desc: "Define o tempo individual do antispam (dono).",
  categoria: "dono",

  executar: async (ctx) => {
    if (!ctx.eDono) return ctx.reply(__rmd_wrap("👑 Este comando é exclusivo do meu dono."));
    const arg = (ctx.args || [])[0];
    const { min, max } = getLimitesAntispam();

    if (!arg) {
      return ctx.reply(__rmd_wrap(
        `╭━━━ 🛡 *ANTISPAM — TEMPO INDIVIDUAL*\n` +
        `├› Atual: *${getIndivSeg()}s*\n` +
        `├› Sistema: *${isAntispamAtivo() ? "ATIVO ✅" : "DESATIVADO ❌"}*\n` +
        `├›\n` +
        `├› Uso: ${ctx.prefixoUsado || ctx.prefixo}addtempspami <segundos>\n` +
        `├› Ex.: ${ctx.prefixoUsado || ctx.prefixo}addtempspami 5s\n` +
        `├› Limites: ${min}s – ${max}s\n` +
        `╰› 🩷 Rayssa MD`
      ));
    }

    const seg = _parseSeg(arg);
    if (seg == null) return ctx.reply(__rmd_wrap(`🩷 Valor inválido. Ex.: ${ctx.prefixo}addtempspami 5s`));
    if (!setIndivSeg(seg)) return ctx.reply(__rmd_wrap(`🩷 Tempo fora dos limites (${min}s – ${max}s).`));

    return ctx.reply(__rmd_wrap(
      `✅ Tempo *individual* do antispam definido para *${seg}s*.\n` +
      (isAntispamAtivo() ? "" : `\n💡 Ative com: ${ctx.prefixo}tempspam`)
    ));
  },
};
