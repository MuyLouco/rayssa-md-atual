import axios from "axios";
import { TOKEN_CP } from '../../config/tokens.js';
const TOKEN = TOKEN_CP;


export default {
  nome:    'fotohd',
  aliases: ['fthd', 'hd', 'upscale'],
  desc:    'Melhora a qualidade de uma imagem para HD 📸',
  categoria: 'midia',

  async executar(ctx) {
    const imageUrl = ctx.args.join(' ').trim()

    if (!imageUrl) return ctx.reply(
      `❌ Uso: ${ctx.prefixo}fotohd <link_da_imagem>`
    )

    await ctx.react('⏳')

    try {
      const apiUrl = `https://api.cloudpaniel.com.br/api/quality/modulev1?url=${encodeURIComponent(imageUrl)}&Token=${TOKEN}`
      const { data } = await axios.get(apiUrl, { timeout: 60000 })

      if (!data.ok) {
        await ctx.react('❌')
        return ctx.reply('❌ Erro ao processar a imagem. Verifique o link.')
      }

      const { buf } = await axios.get(data.image_url, {
        responseType: 'arraybuffer',
        timeout: 60000,
      }).then(r => ({ buf: Buffer.from(r.data) }))

      await ctx.conn.sendMessage(ctx.jid, {
        image: buf,
        mimetype: data.source_mime || 'image/jpeg',
        caption:
          `✅ *Cloud Quality HD*\n\n` +
          `📐 *Resolução:* ${data.width}×${data.height}\n` +
          `📏 *Original:* ${data.source_width}×${data.source_height}\n` +
          `🎯 *Target:* ${data.target_resolution}\n` +
          `⚡ *Latência:* ${data.latency_ms}ms`,
      }, { quoted: ctx.msg })

      await ctx.react('✅')
    } catch (e) {
      await ctx.react('❌')
      ctx.reply(`❌ Erro ao processar: _${e.message}_`)
    }
  },
}
