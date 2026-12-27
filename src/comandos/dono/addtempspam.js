import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { setGeralSeg, getGeralSeg, getLimitesAntispam, isAntispamAtivo } from "../../sistemas/antispam.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/dono/addtempspam.js               \\
//   Define o tempo GERAL do antispam (por chat).           \\
//   Uso: !addtempspam 5s | !addtempspam 5                  \\
// ════════════════════════════════════════════════════════ \\

function _parseSeg(txt) {
  const raw = String(txt || "").trim().toLowerCase();
  const m = raw.match(/^(\d+)\s*(s|seg|segundos?)?$/);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  return Number.isFinite(n) ? n : null;
}

export default {
  nome: "addtempspam",
  aliases: ["settempspam", "tempspamgeral"],
  desc: "Define o tempo geral do antispam (dono).",
  categoria: "dono",

  executar: async (ctx) => {
    if (!ctx.eDono) return ctx.reply(__rmd_wrap("👑 Este comando é exclusivo do meu dono."));
    const arg = (ctx.args || [])[0];
    const { min, max } = getLimitesAntispam();

    if (!arg) {
      return ctx.reply(__rmd_wrap(
        `╭━━━ 🛡 *ANTISPAM — TEMPO GERAL*\n` +
        `├› Atual: *${getGeralSeg()}s*\n` +
        `├› Sistema: *${isAntispamAtivo() ? "ATIVO ✅" : "DESATIVADO ❌"}*\n` +
        `├›\n` +
        `├› Uso: ${ctx.prefixoUsado || ctx.prefixo}addtempspam <segundos>\n` +
        `├› Ex.: ${ctx.prefixoUsado || ctx.prefixo}addtempspam 5s\n` +
        `├› Limites: ${min}s – ${max}s\n` +
        `╰› 🩷 Rayssa MD`
      ));
    }

    const seg = _parseSeg(arg);
    if (seg == null) return ctx.reply(__rmd_wrap(`🩷 Valor inválido. Ex.: ${ctx.prefixo}addtempspam 5s`));
    if (!setGeralSeg(seg)) return ctx.reply(__rmd_wrap(`🩷 Tempo fora dos limites (${min}s – ${max}s).`));

    return ctx.reply(__rmd_wrap(
      `✅ Tempo *geral* do antispam definido para *${seg}s*.\n` +
      (isAntispamAtivo() ? "" : `\n💡 Ative com: ${ctx.prefixo}tempspam`)
    ));
  },
};
