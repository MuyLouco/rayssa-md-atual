import axios from "axios";
import { TOKEN_CP } from '../../config/tokens.js';
const TOKEN = TOKEN_CP;

const BASES_VALIDAS = ['ABREVIADO', 'CREDILINK', 'RECEITA', 'SIPNI']

export default {
  nome:    'nome',
  aliases: ['consultanome', 'buscanome'],
  desc:    'Consulta pessoas pelo nome completo 🔍',
  categoria: 'consulta',

  async executar(ctx) {
    if (!ctx.args[0]) return ctx.reply(
      `❌ Uso: ${ctx.prefixo}nome <NOME COMPLETO> [BASE]\n` +
      `Bases disponíveis: ABREVIADO, CREDILINK, RECEITA, SIPNI`
    )

    let args = [...ctx.args]
    let base = ''

    const lastArg = args[args.length - 1].toUpperCase()
    if (BASES_VALIDAS.includes(lastArg)) {
      base = lastArg
      args = args.slice(0, -1)
    }

    const query = args.join(' ').trim()
    if (!query) return ctx.reply('❌ Informe um nome válido.')

    await ctx.react('⏳')

    try {
      let url = `https://api.cloudpaniel.com.br/api/consulta/nome?Token=${TOKEN}&q=${encodeURIComponent(query)}`
      if (base) url += `&base=${base}`

      const { data } = await axios.get(url, { timeout: 60000 })

      if (!data.ok) {
        await ctx.react('❌')
        return ctx.reply(`❌ Erro na consulta: ${data.message || 'Resposta inválida'}`)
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
