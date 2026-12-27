import axios from "axios";
import { TOKEN_CP } from '../../config/tokens.js';
const TOKEN = TOKEN_CP;


export default {
  nome:    'cpf',
  aliases: ['consultacpf'],
  desc:    'Consulta dados completos de um CPF 🔍',
  categoria: 'consulta',

  async executar(ctx) {
    const input = ctx.args.join(' ').trim()

    if (!input) return ctx.reply(
      `❌ Uso: ${ctx.prefixo}cpf <número>\n` +
      `Ex: ${ctx.prefixo}cpf 123.456.789-00`
    )

    const cpf = input.replace(/\D/g, '')

    await ctx.react('⏳')

    try {
      const url = `https://api.cloudpaniel.com.br/api/consulta/cpf/completa?q=${cpf}&Token=${TOKEN}`
      const { data } = await axios.get(url, { timeout: 60000 })

      if (!data.ok) {
        await ctx.react('❌')
        return ctx.reply('❌ CPF não encontrado ou erro na consulta.')
      }

      const formatado = data.resultado?.formatado
      if (formatado) {
        await ctx.reply(formatado)
      } else {
        await ctx.reply('❌ Dados recebidos mas sem formatação disponível.')
      }

      await ctx.react('✅')
    } catch (e) {
      await ctx.react('❌')
      ctx.reply(`❌ Erro ao consultar: _${e.message}_`)
    }
  },
}
