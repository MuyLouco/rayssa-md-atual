
import FormData from "form-data";
import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { downloadContentFromMessage } from "../../lib/baileys.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/vip/upscale.js                     \\
//   Melhora a qualidade/resolução de uma imagem citada      \\
//   usando a API da Vyro AI (Remini-like).                  \\
//   Uso: !upscale (citando uma imagem)                       \\
//   Obs: os aliases "hd" e "upscale" também existem em       \\
//   admin/fotohd.js — como esse é carregado por último,      \\
//   ele prevalece nesses dois aliases; use "!remini" para    \\
//   garantir que este comando específico seja chamado.       \\
// ════════════════════════════════════════════════════════ \\

const enhance = (buffer, method) => {
  return new Promise((resolve, reject) => {
    const validos = ["enhance", "recolor", "dehaze"];
    if (!validos.includes(method)) method = validos[0];

    const form = new FormData();
    const headers = {
      "User-Agent": "okhttp/4.9.3",
      Connection: "Keep-Alive",
      "Accept-Encoding": "gzip",
      "X-Requested-With": "XMLHttpRequest",
      "Cache-Control": "no-cache",
    };

    try {
      form.append("model_version", 1, {
        "Content-Transfer-Encoding": "binary",
        contentType: "multipart/form-data; charset=utf-8",
      });
      form.append("image", buffer, {
        filename: `enhance_image_${Date.now()}.jpg`,
        contentType: "image/jpeg",
      });

      const timeout = 30000;
      const timer = setTimeout(() => reject(new Error(`Tempo esgotado após ${timeout / 1000} segundos`)), timeout);

      form.submit(
        {
          url: `https://inferenceengine.vyro.ai/${method}`,
          host: "inferenceengine.vyro.ai",
          path: `/${method}`,
          protocol: "https:",
          headers,
          timeout,
        },
        (err, res) => {
          if (err) {
            clearTimeout(timer);
            return reject(new Error(`Falha ao enviar a requisição: ${err.message}`));
          }

          const chunks = [];
          res.on("data", (chunk) => chunks.push(chunk));
          res.on("end", () => {
            clearTimeout(timer);
            const resultado = Buffer.concat(chunks);
            if (!resultado.length) return reject(new Error("Resultado do processamento veio vazio"));
            resolve(resultado);
          });
          res.on("error", (e) => {
            clearTimeout(timer);
            reject(new Error(`Erro ao receber dados: ${e.message}`));
          });
        }
      );
    } catch (e) {
      reject(new Error(`Erro ao montar a requisição: ${e.message}`));
    }
  });
};

export default {
  nome: "upscale",
  aliases: ["remini"],
  desc: "Melhora a qualidade de uma imagem usando IA ✨",
  categoria: "vip",

  async executar(ctx) {
    const temImagem = ctx.temCitacao && ctx.quotedMsg?.imageMessage;
    if (!temImagem) {
      return ctx.reply(__rmd_wrap(
        `🩷 Responda/cite uma *imagem* com o comando *${ctx.prefixo}upscale*.\nFormatos suportados: JPEG/PNG`
      ));
    }

    await ctx.reply(__rmd_wrap("⏳ _Processando a imagem..._"));

    try {
      const stream = await downloadContentFromMessage(ctx.quotedMsg.imageMessage, "image");
      const chunks = [];
      for await (const chunk of stream) chunks.push(chunk);
      const media = Buffer.concat(chunks);

      if (media.length > 5 * 1024 * 1024) {
        return ctx.reply(__rmd_wrap("🩷 Imagem muito grande! Máximo de 5MB."));
      }

      try {
        const imagemMelhorada = await enhance(media, "enhance");
        await ctx.conn.sendMessage(ctx.jid, {
          image: imagemMelhorada,
          caption: "✨ Qualidade da imagem melhorada com sucesso!",
        }, { quoted: ctx.msg });
      } catch {
        const imagemRecolorida = await enhance(media, "recolor");
        await ctx.conn.sendMessage(ctx.jid, {
          image: imagemRecolorida,
          caption: "✨ Imagem processada com sucesso (modo recolor)!",
        }, { quoted: ctx.msg });
      }

      await ctx.react("✅");
    } catch (e) {
      await ctx.react("❌");
      await ctx.reply(__rmd_wrap(`🩷 Ocorreu um erro: _${e.message}_`));
    }
  },
};
