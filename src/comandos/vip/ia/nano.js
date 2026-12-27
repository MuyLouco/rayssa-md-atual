
import axios from "axios";
import FormData from "form-data";
import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { downloadContentFromMessage } from "../../../lib/baileys.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/geral/ia/nano.js                 \\
//   !nano <prompt> (citando uma imagem) — edita a imagem   \\
//   via API Nano Banana / nanolite (systemzone.store).      \\
// ════════════════════════════════════════════════════════ \\

export default {
  nome:      "nano",
  aliases:   ["nanobanana"],
  desc:      "Edita uma imagem citada com IA (Nano Banana) a partir de um prompt 🍌",
  categoria: "geral",

  executar: async (ctx) => {
    const temImagem = ctx.temCitacao && ctx.quotedMsg?.imageMessage;
    const prompt     = (ctx.args || []).join(" ").trim();

    if (!temImagem) {
      return ctx.reply(__rmd_wrap(
        `╭━━〔 🍌 *NANO BANANA* 〕━━╮\n` +
        `┃\n` +
        `├› 📌 Cite uma *imagem* e use:\n` +
        `├› ${ctx.prefixo}nano coloque um mini carro bugatti\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }
    if (!prompt) {
      return ctx.reply(__rmd_wrap(`🩷 Forneça um prompt para a modificação!\nExemplo: *${ctx.prefixo}nano coloque um mini carro bugatti*`));
    }

    await ctx.react("⏳");

    try {
      const stream = await downloadContentFromMessage(ctx.quotedMsg.imageMessage, "image");
      const chunks = [];
      for await (const chunk of stream) chunks.push(chunk);
      const mediaBuffer = Buffer.concat(chunks);
      if (!mediaBuffer.length) throw new Error("Imagem vazia.");

      const form = new FormData();
      form.append("image", mediaBuffer, "image.png");
      form.append("prompt", prompt);
      form.append("output_format", "png");

      const { data } = await axios.post(
        "https://systemzone.store/api/v2/nanolite?apikey=freekey",
        form,
        {
          headers:          form.getHeaders(),
          maxBodyLength:    Infinity,
          maxContentLength: Infinity,
          timeout:          120000,
        }
      );

      if (!data?.status || !data?.imagem) {
        throw new Error("A API não retornou o resultado esperado.");
      }

      await ctx.conn.sendMessage(ctx.jid, {
        image:   { url: data.imagem },
        caption: __rmd_wrap(
          `╔━᳀『 *NANO BANANA* 』═᳀\n⌬ *Prompt:* ${data.prompt || prompt}\n╚━═━═━═━═━═━═━═━═━═᳀`
        ),
      }, { quoted: ctx.msg });

      await ctx.react("👍");
    } catch (e) {
      await ctx.react("💔");
      await ctx.reply(__rmd_wrap(`🩷 _Erro ao processar a imagem pela API._ ${(e?.message || "").toString().slice(0, 120)}`));
    }
  },
};
