import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { setIASoDono, getEstadoIA } from "../../ajudantes/rayssa_ia.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/dono/rayssaiadono.js               \\
//   !rayssaiadono 1 → IA fica *só pra dono*                 \\
//   !rayssaiadono 0 → libera IA pra todo mundo (herda geral)\\
// ════════════════════════════════════════════════════════ \\

export default {
  nome: "rayssaiadono",
  aliases: ["iasodono", "rayssaonlydono", "iaonlydono"],
  desc: "Restringe a IA da Rayssa apenas ao dono (0/1).",
  categoria: "dono",

  executar: async (ctx) => {
    if (!ctx.eDono) {
      return ctx.reply(__rmd_wrap("🩷 Apenas o *dono* pode configurar isso."));
    }

    const p   = ctx.prefixoUsado || ctx.prefixo || "!";
    const arg = String((ctx.args || [])[0] || "").toLowerCase();

    if (!["0", "1"].includes(arg)) {
      const st = getEstadoIA();
      return ctx.reply(__rmd_wrap(
        `╭━━━ 🧠 *RAYSSA IA — SÓ DONO*\n` +
        `├› Estado: *${st.soDono ? "ATIVADO ✅ (só dono usa IA)" : "DESATIVADO ❌"}*\n` +
        `┃\n` +
        `├› ${p}rayssaiadono 1  _— IA só pra dono_\n` +
        `├› ${p}rayssaiadono 0  _— libera pra geral_\n` +
        `╰› 🩷 Rayssa MD`
      ));
    }

    const on = arg === "1";
    setIASoDono(on);
    return ctx.reply(__rmd_wrap(
      on
        ? "🧠 IA da Rayssa agora é *exclusiva do dono*. ✅"
        : "🧠 IA da Rayssa liberada pra *todos* de novo. ✅"
    ));
  },
};
