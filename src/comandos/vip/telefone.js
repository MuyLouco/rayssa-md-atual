import axios from "axios";
import { TOKEN_CP } from '../../config/tokens.js';
const TOKEN = TOKEN_CP;


export default {
  nome:    'telefone',
  aliases: ['tel', 'fone', 'phone'],
  desc:    'Consulta informações de um número de telefone 📱',
  categoria: 'consulta',

  async executar(ctx) {
    const query = ctx.args.join(' ').trim()

    if (!query) return ctx.reply(
      `❌ Uso: ${ctx.prefixo}telefone <número>\n` +
      `Ex: ${ctx.prefixo}telefone 68999897314`
    )

    await ctx.react('⏳')

    try {
      const url = `https://api.cloudpaniel.com.br/api/consulta/telefone-pro?q=${encodeURIComponent(query)}&Token=${TOKEN}`
      const { data } = await axios.get(url, { timeout: 60000 })

      if (!data.ok) {
        await ctx.react('❌')
        return ctx.reply('❌ Erro ao consultar. Verifique se o número está correto.')
      }

      const formatado = data.resultado?.formatado
      if (!formatado) {
        await ctx.react('❌')
        return ctx.reply('❌ Nenhum resultado encontrado.')
      }

      await ctx.reply(formatado)
      await ctx.react('✅')
    } catch (e) {
      await ctx.react('❌')
      ctx.reply(`❌ Erro: _${e.message}_`)
    }
  },
}
