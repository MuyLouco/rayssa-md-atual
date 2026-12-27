import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { downloadContentFromMessage } from "../../lib/baileys.js";
import { addAutoAudioMp3 } from "../../sistemas/autoaudio.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/dono/addmp3.js                     \\
//   !addmp3 <palavra> — marque (responda) um ÁUDIO com      \\
//   esse comando + a palavra na frente pra cadastrar.       \\
//   Sempre que a palavra aparecer numa msg do grupo (com    \\
//   !autoaudio 1 ativo), o bot manda esse áudio de volta.   \\
// ════════════════════════════════════════════════════════ \\

export default {
  nome: "addmp3",
  aliases: ["addaudio", "setmp3", "cadastraraudio"],
  soGrupo: true,
  executar: async (ctx) => {
    if (!ctx.eDono)
      return ctx.reply(__rmd_wrap("🩷 Apenas o *dono* pode cadastrar áudios do autoaudio."));

    const p = ctx.prefixo;
    const palavra = (ctx.args || []).join(" ").trim();

    const qMsg = ctx.temCitacao ? ctx.quotedMsg : null;
    const audioNode = qMsg?.audioMessage || qMsg?.pttMessage
      || qMsg?.ephemeralMessage?.message?.audioMessage
      || qMsg?.ephemeralMessage?.message?.pttMessage;

    if (!palavra || !audioNode) {
      return ctx.reply(__rmd_wrap(
        `╭── 🎧 *ADDMP3* ┣━━━━━━━━━━━━━━╮\n` +
        `├› Marque (responda) um *áudio* e use:\n` +
        `├› ${p}addmp3 <palavra>\n` +
        `┃\n` +
        `├› Ex: responda um áudio com\n` +
        `├› *${p}addmp3 bom dia*\n` +
        `┃\n` +
        `├› Depois ative com *${p}autoaudio 1*.\n` +
        `├› Sempre que alguém mandar "bom dia"\n` +
        `├› no grupo, o bot manda esse áudio.\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    await ctx.react("⏳");
    try {
      const stream = await downloadContentFromMessage(audioNode, "audio");
      const chunks = [];
      for await (const c of stream) chunks.push(c);
      const buffer = Buffer.concat(chunks);
      if (!buffer.length) throw new Error("áudio vazio, não foi possível baixar.");

      const { key } = addAutoAudioMp3(ctx.jid, palavra, buffer, {
        mimetype: audioNode.mimetype || "audio/ogg; codecs=opus",
        ptt: audioNode.ptt !== false,
        addedBy: ctx.autorNumber,
      });

      await ctx.react("✅");
      return ctx.reply(__rmd_wrap(
        `╭── ✅ *ADDMP3* ┣━━━━━━━━━━━━━━╮\n` +
        `├› 🔑 Palavra: *${key}*\n` +
        `├› 🎧 Áudio cadastrado com sucesso!\n` +
        `┃\n` +
        `├› Ative o sistema com *${p}autoaudio 1*\n` +
        `├› (se ainda não estiver ativo).\n` +
        `├› Ver todos: ${p}listmp3\n` +
        `├› Remover: ${p}delmp3 <palavra>\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    } catch (e) {
      await ctx.react("❌");
      return ctx.reply(__rmd_wrap(`🩷 Erro ao cadastrar o áudio: _${e.message}_`));
    }
  },
};
