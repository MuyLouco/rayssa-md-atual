import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { removeAutoAudioMp3 } from "../../sistemas/autoaudio.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/dono/delmp3.js                     \\
//   !delmp3 <palavra> — remove a palavra e o áudio          \\
//   cadastrados no autoaudio do grupo.                       \\
// ════════════════════════════════════════════════════════ \\

export default {
  nome: "delmp3",
  aliases: ["rmmp3", "removermp3", "delaudio"],
  soGrupo: true,
  executar: async (ctx) => {
    if (!ctx.eDono)
      return ctx.reply(__rmd_wrap("🩷 Apenas o *dono* pode remover áudios do autoaudio."));

    const p = ctx.prefixo;
    const palavra = (ctx.args || []).join(" ").trim();
    if (!palavra) {
      return ctx.reply(__rmd_wrap(`🩷 Use: ${p}delmp3 <palavra>`));
    }

    const ok = removeAutoAudioMp3(ctx.jid, palavra);
    if (!ok) {
      return ctx.reply(__rmd_wrap(`🩷 Palavra *${palavra}* não encontrada no autoaudio.`));
    }

    return ctx.reply(__rmd_wrap(
      `╭── ✅ *DELMP3* ┣━━━━━━━━━━━━━━╮\n` +
      `├› Palavra *${palavra}* removida.\n` +
      `╰┣━━━━━━━━━━━━━━╯`
    ));
  },
};
