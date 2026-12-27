import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { listAutoAudioMp3, getAutoAudioOn } from "../../sistemas/autoaudio.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/dono/listmp3.js                    \\
//   !listmp3 — lista as palavras-chave cadastradas no       \\
//   autoaudio do grupo atual.                                \\
// ════════════════════════════════════════════════════════ \\

export default {
  nome: "listmp3",
  aliases: ["listaraudio", "listaraudios", "mp3s"],
  soGrupo: true,
  executar: async (ctx) => {
    if (!ctx.eDono)
      return ctx.reply(__rmd_wrap("🩷 Apenas o *dono* pode ver a lista do autoaudio."));

    const p = ctx.prefixo;
    const lista = listAutoAudioMp3(ctx.jid);
    const ativo = getAutoAudioOn(ctx.jid);

    if (!lista.length) {
      return ctx.reply(__rmd_wrap(
        `╭── 🎧 *AUTOAUDIO* ┣━━━━━━━━━━━━━━╮\n` +
        `├› Status: ${ativo ? "🟢 ativo" : "🔴 inativo"}\n` +
        `├› Nenhuma palavra cadastrada ainda.\n` +
        `┃\n` +
        `├› Cadastre marcando um áudio com:\n` +
        `├› ${p}addmp3 <palavra>\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    const itens = lista.map((r, i) => `├› ◈ ${i + 1}. *${r.palavra}*`);
    return ctx.reply(__rmd_wrap(
      `╭── 🎧 *AUTOAUDIO* ┣━━━━━━━━━━━━━━╮\n` +
      `├› Status: ${ativo ? "🟢 ativo" : "🔴 inativo"}\n` +
      `├› 📊 Total: ${lista.length} palavra(s)\n` +
      `┃\n` +
      itens.join("\n") + `\n` +
      `┃\n` +
      `├› ➕ ${p}addmp3 <palavra>\n` +
      `├› ❌ ${p}delmp3 <palavra>\n` +
      `╰┣━━━━━━━━━━━━━━╯`
    ));
  },
};
