
import axios from "axios";
import FormData from "form-data";
import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { downloadContentFromMessage } from "../../../lib/baileys.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/geral/ia/nano2.js                \\
//   !nano2 <prompt> (citando uma imagem) — edita a imagem  \\
//   via API DeepAI (systemzone.store).                      \\
// ════════════════════════════════════════════════════════ \\

export default {
  nome:      "nano2",
  aliases:   ["deepedit"],
  desc:      "Edita uma imagem citada com IA (DeepAI) a partir de um prompt 🎨",
  categoria: "geral",

  executar: async (ctx) => {
    const temImagem = ctx.temCitacao && ctx.quotedMsg?.imageMessage;
    const prompt     = (ctx.args || []).join(" ").trim();

    if (!temImagem) {
      return ctx.reply(__rmd_wrap(
        `╭━━〔 🎨 *NANO2 / DEEP EDIT* 〕━━╮\n` +
        `┃\n` +
        `├› 📌 Cite uma *imagem* e use:\n` +
        `├› ${ctx.prefixo}nano2 transforme em anime\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }
    if (!prompt) {
      return ctx.reply(__rmd_wrap(`🩷 Forneça um prompt!\nExemplo: *${ctx.prefixo}nano2 transforme em anime*`));
    }

    await ctx.react("⏳");

    try {
      const stream = await downloadContentFromMessage(ctx.quotedMsg.imageMessage, "image");
      const chunks = [];
      for await (const chunk of stream) chunks.push(chunk);
      const mediaBuffer = Buffer.concat(chunks);
      if (!mediaBuffer.length) throw new Error("Imagem vazia.");

      const form = new FormData();
      form.append("image", mediaBuffer, "image.jpg");
      form.append("prompt", prompt);

      const { data } = await axios.post(
        "https://systemzone.store/api/v2/edit/deepai",
        form,
        { headers: { ...form.getHeaders() }, timeout: 120000 }
      );

      if (!data?.status || !data?.imagem) {
        throw new Error(data?.message || "API não retornou imagem.");
      }

      await ctx.conn.sendMessage(ctx.jid, {
        image:   { url: data.imagem },
        caption: __rmd_wrap(
          `╔━᳀『 *DEEP EDIT* 』═᳀\n⌬ *Prompt:* ${prompt}\n╚━═━═━═━═━═━═━═━═━═᳀`
        ),
      }, { quoted: ctx.msg });

      await ctx.react("✅");
    } catch (e) {
      await ctx.react("❌");
      await ctx.reply(__rmd_wrap(`🩷 _Erro ao processar a imagem:_ ${(e?.message || "Tente novamente.").toString().slice(0, 150)}`));
    }
  },
};
