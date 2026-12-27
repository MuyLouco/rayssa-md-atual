import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import {
  isAntispamAtivo, setAntispamAtivo,
  getGeralSeg, getIndivSeg,
} from "../../sistemas/antispam.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/dono/tempspam.js                  \\
//   Ativa/desativa o sistema antispam.                     \\
// ════════════════════════════════════════════════════════ \\

export default {
  nome: "tempspam",
  aliases: ["antispam", "spamtoggle"],
  desc: "Ativa/desativa o sistema antispam (dono).",
  categoria: "dono",

  executar: async (ctx) => {
    if (!ctx.eDono) return ctx.reply(__rmd_wrap("👑 Este comando é exclusivo do meu dono."));

    const arg = String((ctx.args || [])[0] || "").toLowerCase();
    const p = ctx.prefixoUsado || ctx.prefixo;

    let novoEstado;
    if (["on", "ativar", "ativo", "1", "sim"].includes(arg))       novoEstado = true;
    else if (["off", "desativar", "desligar", "0", "nao", "não"].includes(arg)) novoEstado = false;
    else                                                            novoEstado = !isAntispamAtivo();

    setAntispamAtivo(novoEstado);

    return ctx.reply(__rmd_wrap(
      `╭━━━ 🛡 *ANTISPAM*\n` +
      `├› Sistema: *${novoEstado ? "ATIVO ✅" : "DESATIVADO ❌"}*\n` +
      `├› ⏳ Geral:      *${getGeralSeg()}s*\n` +
      `├› 👤 Individual: *${getIndivSeg()}s*\n` +
      `├›\n` +
      `├› ${p}addtempspam <seg>   — tempo geral\n` +
      `├› ${p}addtempspami <seg>  — tempo individual\n` +
      `├› ${p}tempspam            — liga/desliga\n` +
      `╰› 🩷 Rayssa MD`
    ));
  },
};
