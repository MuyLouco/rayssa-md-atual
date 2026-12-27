import axios from "axios";
import { TOKEN_CP } from '../../config/tokens.js';
const TOKEN = TOKEN_CP;


export default {
  nome:      'gptimg',
  aliases:   ['gerarimg', 'imagemia'],
  desc:      'Gera imagem com IA a partir de uma descrição 🎨',
  categoria: 'geral',

  async executar(ctx) {
    const prompt = ctx.args.join(' ').trim()
    if (!prompt) return ctx.reply(
      `❌ Uso: ${ctx.prefixo}gptimg <descrição>\n` +
      `Ex: ${ctx.prefixo}gptimg A cute cyber robot waving hello`
    )

    await ctx.react('⏳')

    try {
      const url = `https://api.cloudpaniel.com.br/api/ai/chatgpt-imagem?Token=${TOKEN}&prompt=${encodeURIComponent(prompt)}`
      const { data } = await axios.get(url, { timeout: 60000 })

      if (!data?.ok) {
        await ctx.react('❌')
        return ctx.reply(`❌ Erro ao gerar imagem: ${data?.message || JSON.stringify(data)}`)
      }

      // A API retorna "image_url", não "download_url"
      const imageUrl = data?.image_url || data?.download_url
      if (!imageUrl) {
        await ctx.react('❌')
        return ctx.reply(`❌ API não retornou URL da imagem. Resposta: ${JSON.stringify(data)}`)
      }

      await ctx.conn.sendMessage(ctx.jid, {
        image:   { url: imageUrl },
        caption: '🎨 Imagem gerada com sucesso!',
      }, { quoted: ctx.msg })

      await ctx.react('✅')
    } catch (e) {
      await ctx.react('❌')
      ctx.reply(`❌ Erro na requisição: ${e.message}`)
    }
  },
}
