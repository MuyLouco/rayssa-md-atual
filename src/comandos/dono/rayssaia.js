import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { setIAGlobal, getEstadoIA } from "../../ajudantes/rayssa_ia.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/dono/rayssaia.js                   \\
//   !rayssaia 1  → ativa a IA da Rayssa globalmente          \\
//   !rayssaia 0  → desativa a IA em TUDO (até pra dono)      \\
// ════════════════════════════════════════════════════════ \\

export default {
  nome: "rayssaia",
  aliases: ["iarayssa", "iageral", "rayssaiageral"],
  desc: "Ativa/desativa a IA da Rayssa globalmente (0/1).",
  categoria: "dono",

  executar: async (ctx) => {
    if (!ctx.eDono) {
      return ctx.reply(__rmd_wrap("🩷 Apenas o *dono* pode ligar/desligar a IA global."));
    }

    const p   = ctx.prefixoUsado || ctx.prefixo || "!";
    const arg = String((ctx.args || [])[0] || "").toLowerCase();

    if (!["0", "1"].includes(arg)) {
      const st = getEstadoIA();
      return ctx.reply(__rmd_wrap(
        `╭━━━ 🧠 *RAYSSA IA — GLOBAL*\n` +
        `├› Estado atual: *${st.global ? "ATIVADA ✅" : "DESATIVADA ❌"}*\n` +
        `├› Só pra dono: *${st.soDono ? "SIM" : "não"}*\n` +
        `┃\n` +
        `├› ${p}rayssaia 1  _— ativa a IA_\n` +
        `├› ${p}rayssaia 0  _— desativa em tudo (até pra dono)_\n` +
        `╰› 🩷 Rayssa MD`
      ));
    }

    const on = arg === "1";
    setIAGlobal(on);
    return ctx.reply(__rmd_wrap(
      on
        ? "🧠 IA da Rayssa *ATIVADA* globalmente. ✅"
        : "🧠 IA da Rayssa *DESATIVADA* em tudo (até pra dono). ❌"
    ));
  },
};
