
import axios from "axios";
import FormData from "form-data";
import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { downloadContentFromMessage } from "../../lib/baileys.js";
import { SYS_API_BASE, SYS_API_KEY } from "../../config/tokens.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/vip/edit.js                        \\
//   Edita uma imagem citada com IA e devolve, junto com a   \\
//   edição, um áudio da Yuka comentando o resultado (TTS).  \\
//   Uso: !edit <instruções> (citando uma imagem)             \\
// ════════════════════════════════════════════════════════ \\

// ─── Divide um texto longo em blocos de até `maxChars` respeitando espaços ──
function dividirTextoParaTTS(texto, maxChars = 99) {
  const palavras = String(texto || "").split(" ");
  const blocos = [];
  let blocoAtual = "";

  for (const palavra of palavras) {
    if ((blocoAtual + " " + palavra).trim().length <= maxChars) {
      blocoAtual = (blocoAtual + " " + palavra).trim();
    } else {
      if (blocoAtual) blocos.push(blocoAtual);
      blocoAtual = palavra;
    }
  }
  if (blocoAtual) blocos.push(blocoAtual);
  return blocos;
}

// ─── Pede pra IA um comentário curto e engraçado sobre a edição ─────────────
async function obterComentarioDaIA(promptEdicao) {
  try {
    const promptDefinido =
      `Você é a Yuka-Bot, uma inteligência artificial viva, carismática e engraçada. ` +
      `O usuário pediu para editar uma foto com a seguinte instrução: "${promptEdicao}". ` +
      `Dê uma resposta curtíssima (máximo de 70 caracteres), engraçada ou irônica dando ` +
      `a sua opinião sobre o resultado dessa ideia na foto. Não use emojis, asteriscos, ` +
      `aspas ou pontuações estranhas, escreva apenas o texto corrido e simples para o ` +
      `áudio ser gerado perfeitamente.`;

    const url = `${SYS_API_BASE}/api/ia/deepai?text=${encodeURIComponent("comente essa edicao de forma falada")}&prompt=${encodeURIComponent(promptDefinido)}&apikey=${SYS_API_KEY}`;
    const { data } = await axios.get(url, { timeout: 15000 });
    const textoResposta = data?.result || data?.response || data?.text || "";

    return textoResposta.replace(/[*_`~\n\r"']/g, "").trim();
  } catch {
    return "Prontinho Ficou simplesmente perfeito";
  }
}

async function gerarAudioTTS(textoBloco) {
  const url = `${SYS_API_BASE}/api/tts?apikey=${SYS_API_KEY}&text=${encodeURIComponent(textoBloco)}&model=nahida`;
  const { data } = await axios.get(url, { timeout: 25000 });
  return data;
}

export default {
  nome: "edit",
  aliases: ["editar", "reedit", "editaia"],
  desc: "Edita imagens com IA e recebe a reação da Yuka em áudio 🎨",
  categoria: "vip",

  async executar(ctx) {
    const promptEdicao = (ctx.args || []).join(" ").trim();

    if (!promptEdicao) {
      return ctx.reply(__rmd_wrap(
        `🎨 *Como usar o Editor de Imagens IA:*\n\n` +
        `Responda a uma foto usando:\n` +
        `\`${ctx.prefixo}edit adicione óculos escuros e cabelo azul\``
      ));
    }

    const temImagem = ctx.temCitacao && ctx.quotedMsg?.imageMessage;
    if (!temImagem) {
      return ctx.reply(__rmd_wrap("🩷 Cite uma *imagem válida* junto com o comando."));
    }

    await ctx.react("🔍");

    let imagemBuffer;
    try {
      const stream = await downloadContentFromMessage(ctx.quotedMsg.imageMessage, "image");
      const chunks = [];
      for await (const chunk of stream) chunks.push(chunk);
      imagemBuffer = Buffer.concat(chunks);
      if (!imagemBuffer.length) throw new Error("Imagem vazia.");
    } catch {
      await ctx.react("❌");
      return ctx.reply(__rmd_wrap("🩷 Não consegui baixar a imagem. Tente citar uma foto válida."));
    }

    await ctx.react("⏳");

    try {
      // ── 1. Comentário da Yuka (usado no áudio) ──────────────────
      const comentarioYuka = await obterComentarioDaIA(promptEdicao);

      // ── 2. Envia a imagem + prompt pra API de edição ────────────
      const form = new FormData();
      form.append("image", imagemBuffer, { filename: "imagem.jpg", contentType: "image/jpeg" });
      form.append("prompt", promptEdicao);
      form.append("apikey", SYS_API_KEY);

      const { data } = await axios.post(`${SYS_API_BASE}/api/v2/edit/deepai`, form, {
        headers: form.getHeaders(),
        maxBodyLength: Infinity,
        maxContentLength: Infinity,
        timeout: 75000,
      });

      const urlResultado = data?.imagem || data?.result || data?.download_url || data?.url;
      if (!urlResultado) {
        await ctx.react("❌");
        return ctx.reply(__rmd_wrap("🩷 A IA não devolveu um resultado válido para esta edição."));
      }

      // ── 3. Envia a imagem editada ────────────────────────────────
      await ctx.react("📥");
      const urlSegura = String(urlResultado).replace("http://", "https://");

      const mensagemEnviada = await ctx.conn.sendMessage(ctx.jid, {
        image: { url: urlSegura },
        caption: __rmd_wrap(`✨ *Imagem editada com sucesso!*\n💡 *Prompt:* _${promptEdicao}_`),
        mimetype: "image/jpeg",
      }, { quoted: ctx.msg });

      // ── 4. Gera e envia o áudio da Yuka comentando ───────────────
      const blocosDeTexto = dividirTextoParaTTS(comentarioYuka, 99);
      const buffersAudio = [];

      for (const bloco of blocosDeTexto) {
        try {
          const dadosTTS = await gerarAudioTTS(bloco);
          if (dadosTTS?.download_url) {
            const urlAudioSegura = String(dadosTTS.download_url).replace("http://", "https://");
            const resAudio = await axios.get(urlAudioSegura, { responseType: "arraybuffer", timeout: 15000 });
            if (resAudio?.data) buffersAudio.push(Buffer.from(resAudio.data));
          }
        } catch { /* segue pro próximo bloco */ }
      }

      if (buffersAudio.length > 0) {
        const audioUnificado = Buffer.concat(buffersAudio);
        await ctx.conn.sendMessage(ctx.jid, {
          audio: audioUnificado,
          mimetype: "audio/mpeg",
          fileName: "Yuka_Completo.mp3",
          ptt: false,
        }, { quoted: mensagemEnviada || ctx.msg });
      } else {
        await ctx.conn.sendMessage(ctx.jid, {
          text: __rmd_wrap(`🔊 *Yuka:* ${comentarioYuka}`),
        }, { quoted: mensagemEnviada || ctx.msg });
      }

      await ctx.react("✅");
    } catch (e) {
      await ctx.react("❌");
      const erroServidor = e?.response?.data ? JSON.stringify(e.response.data) : e.message;
      await ctx.reply(__rmd_wrap(`🩷 Erro na API do Editor: _${String(erroServidor).slice(0, 150)}_`));
    }
  },
};
