import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { getAntipv, setAntipv } from "../../banco/db.js";
import { parseBin } from "../../ajudantes/bin_toggle.js";

// ════════════════════════════════════════════════════════ \\
//   ANTI-PV — três estados: off | ignore (1) | block       \\
//   Padrão binário 1/0; "block" como argumento extra.      \\
// ════════════════════════════════════════════════════════ \\

function rot(v) {
  if (v === "block")  return "🚫 Bloqueia";
  if (v === "ignore") return "🙈 Ignora";
  return "❌ Desativado";
}

export default {
  nome: "antipv", aliases: ["antiprivado", "nopv"],
  executar: async (ctx) => {
    if (!ctx.eDono)
      return ctx.reply(__rmd_wrap("👑 Este comando é exclusivo do meu dono."));

    const arg   = (ctx.args[0] || "").toLowerCase().trim();
    const atual = getAntipv();
    const p     = ctx.prefixo;

    // sem arg → manual
    if (!arg) {
      return ctx.reply(__rmd_wrap(
        `╭── 🔒 *ANTI-PV* ┣━━━━━━━━━━━━━━╮\n` +
        `├› Use: ${p}antipv *1*      (ignorar)\n` +
        `├›      ${p}antipv *0*      (desativar)\n` +
        `├›      ${p}antipv *block*  (bloquear)\n` +
        `├› Estado atual: ${rot(atual)}\n` +
        `┃\n` +
        `├› 📖 *Manual:*\n` +
        `├› Controla o que acontece quando\n` +
        `├› alguém chama o bot no privado.\n` +
        `├› • *1/ignore* → ignora as msgs\n` +
        `├› • *block*    → bloqueia o usuário\n` +
        `├› • *0/off*    → liberado\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    if (arg === "block" || arg === "bloquear") {
      setAntipv("block");
      return ctx.reply(__rmd_wrap(`🩷 *Anti-PV* em modo *bloqueio*. ✅`));
    }

    const bin = parseBin(arg);
    if (bin === true) {
      setAntipv("ignore");
      return ctx.reply(__rmd_wrap(`🩷 *Anti-PV* ativado (modo *ignorar*). ✅`));
    }
    if (bin === false) {
      setAntipv("off");
      return ctx.reply(__rmd_wrap(`🩷 *Anti-PV* desativado. ✅`));
    }

    return ctx.reply(__rmd_wrap(`🩷 Use: ${p}antipv *1* | *0* | *block*`));
  },
};
