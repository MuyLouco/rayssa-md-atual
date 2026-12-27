import axios from "axios";
import { TOKEN_CP } from '../../../config/tokens.js';
const TOKEN = TOKEN_CP;


import { iaLiberada, motivoBloqueio } from "../../../ajudantes/rayssa_ia.js";

export default {
  nome:      'geminimsc',
  aliases:   ['musicaia', 'gerarmusica', 'lyria'],
  desc:      'Gera música original com IA (Lyria/Gemini) 🎵',
  categoria: 'geral',

  async executar(ctx) {
    if (!iaLiberada(ctx)) {
      const m = motivoBloqueio(ctx);
      const msg = m === 'restrita_ao_dono'
        ? '🧠 A IA da Rayssa está *restrita ao dono* no momento.'
        : m === 'desativada_grupo'
          ? '🧠 A IA da Rayssa está *desativada nesse grupo*.'
          : '🧠 A IA da Rayssa está *desativada* no momento.';
      try { await ctx.react('🚫'); } catch {}
      return ctx.reply(msg);
    }
    const prompt = ctx.args.join(' ').trim()
    if (!prompt) return ctx.reply(
      `❌ Uso: ${ctx.prefixo}geminimsc <descrição>\n\n` +
      `Ex: ${ctx.prefixo}geminimsc pagode animado 80bpm com cavaquinho e pandeiro, clima festivo, 30 segundos`
    )

    await ctx.react('⏳')
    await ctx.reply('🎵 _Gerando música com Lyria... pode demorar um pouco._')

    try {
      const { data } = await axios.get('https://api.cloudpaniel.com.br/api/ai/gemini/musica', {
        params:  { prompt, Token: TOKEN },
        timeout: 120000,
      })

      if (!data?.ok) {
        await ctx.react('❌')
        return ctx.reply(`❌ Erro ao gerar música: ${data?.error?.message || data?.message || 'Falha na API.'}`)
      }

      if (!data?.mp3_url && !data?.mp4_url) {
        await ctx.react('❌')
        return ctx.reply(`❌ API não retornou mídia. Resposta: ${JSON.stringify(data)}`)
      }

      // Envia o áudio MP3
      if (data.mp3_url) {
        await ctx.conn.sendMessage(ctx.jid, {
          audio:    { url: data.mp3_url },
          mimetype: 'audio/mpeg',
        }, { quoted: ctx.msg })
      }

      // Envia o vídeo com waveform visual
      if (data.mp4_url) {
        await ctx.conn.sendMessage(ctx.jid, {
          video:   { url: data.mp4_url },
          caption: `🎶 *${data.filename?.replace('.mp3', '') || 'Música gerada'}*\n_Gerada com Lyria (Google)_`,
        }, { quoted: ctx.msg })
      }

      await ctx.react('✅')
    } catch (e) {
      await ctx.react('❌')
      ctx.reply(`❌ Erro na requisição: ${e.message}`)
    }
  },
}
