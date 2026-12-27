import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { setIAGrupo, getEstadoIA } from "../../ajudantes/rayssa_ia.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/dono/rayssagp.js                   \\
//   !rayssagp 1 → ativa a IA nesse grupo (override)         \\
//   !rayssagp 0 → desativa a IA nesse grupo                 \\
//   Mesmo que a IA esteja desativada geral, o dono pode      \\
//   ativar num grupo específico com esse comando.            \\
// ════════════════════════════════════════════════════════ \\

export default {
  nome: "rayssagp",
  aliases: ["iagp", "rayssaiagp", "iagrupo"],
  desc: "Ativa/desativa a IA da Rayssa nesse grupo (0/1).",
  categoria: "dono",
  soGrupo: true,

  executar: async (ctx) => {
    if (!ctx.eDono) {
      return ctx.reply(__rmd_wrap("🩷 Apenas o *dono* pode configurar a IA por grupo."));
    }
    if (!ctx.eGrupo) {
      return ctx.reply(__rmd_wrap("🩷 Esse comando é *só em grupo*."));
    }

    const p   = ctx.prefixoUsado || ctx.prefixo || "!";
    const arg = String((ctx.args || [])[0] || "").toLowerCase();

    if (!["0", "1", "reset"].includes(arg)) {
      const st = getEstadoIA();
      const atual = Object.prototype.hasOwnProperty.call(st.grupos, ctx.jid)
        ? (st.grupos[ctx.jid] ? "ATIVADA ✅ (override)" : "DESATIVADA ❌ (override)")
        : `HERDA GERAL (${st.global ? "ATIVADA ✅" : "DESATIVADA ❌"})`;
      return ctx.reply(__rmd_wrap(
        `╭━━━ 🧠 *RAYSSA IA — GRUPO*\n` +
        `├› Estado nesse grupo: *${atual}*\n` +
        `┃\n` +
        `├› ${p}rayssagp 1     _— ativa nesse grupo_\n` +
        `├› ${p}rayssagp 0     _— desativa nesse grupo_\n` +
        `├› ${p}rayssagp reset _— volta pro geral_\n` +
        `╰› 🩷 Rayssa MD`
      ));
    }

    if (arg === "reset") {
      setIAGrupo(ctx.jid, null);
      return ctx.reply(__rmd_wrap("🧠 IA desse grupo agora *segue o geral*. ✅"));
    }

    const on = arg === "1";
    setIAGrupo(ctx.jid, on);
    return ctx.reply(__rmd_wrap(
      on
        ? "🧠 IA da Rayssa *ATIVADA* nesse grupo. ✅"
        : "🧠 IA da Rayssa *DESATIVADA* nesse grupo. ❌"
    ));
  },
};
