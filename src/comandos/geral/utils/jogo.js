import axios from "axios";
import { TOKEN_CP } from '../../../config/tokens.js';
const TOKEN = TOKEN_CP;


const LIGAS = {
  'Brazilian Serie A':          'Brasileirão Série A',
  'Brazilian Serie B':          'Brasileirão Série B',
  'Brazilian Serie C':          'Brasileirão Série C',
  'UEFA Champions League':      'Champions League',
  'UEFA Europa League':         'Europa League',
  'English Premier League':     'Premier League',
  'Spanish La Liga':            'La Liga',
  'German Bundesliga':          'Bundesliga',
  'Italian Serie A':            'Serie A (Itália)',
  'French Ligue 1':             'Ligue 1',
  'Argentine Liga Profesional': 'Liga Argentina',
  'Copa Libertadores':          'Copa Libertadores',
  'Copa do Brasil':             'Copa do Brasil',
}

function formatarData(dataStr) {
  const d = new Date(dataStr)
  if (isNaN(d)) return dataStr
  return d.toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day:      '2-digit',
    month:    '2-digit',
    year:     'numeric',
    hour:     '2-digit',
    minute:   '2-digit',
  })
}

export default {
  nome:      'jogo',
  aliases:   ['partida'],
  desc:      'Próximos jogos de um time de futebol 📅',
  categoria: 'geral',

  async executar(ctx) {
    const nome = ctx.args.join(' ').trim()
    if (!nome) return ctx.reply('❌ Informe o nome do time. Ex: !jogo Flamengo')

    await ctx.react('⏳')

    try {
      const url = `https://api.cloudpaniel.com.br/api/noticias/futebol/proximo-jogo?nome=${encodeURIComponent(nome)}&Token=${TOKEN}`
      const { data } = await axios.get(url, { timeout: 30000 })

      if (!data.ok) {
        await ctx.react('❌')
        return ctx.reply('❌ Erro ao buscar os jogos. Verifique o nome do time.')
      }

      if (!data.proximos_jogos || data.proximos_jogos.length === 0) {
        await ctx.react('❌')
        return ctx.reply(`❌ Nenhum jogo encontrado para "${nome}".`)
      }

      // Filtra só jogos que ainda vão acontecer
      const agora = new Date()
      const jogos = data.proximos_jogos.filter(j => new Date(j.data) > agora)

      if (jogos.length === 0) {
        await ctx.react('❌')
        return ctx.reply(`❌ Nenhum jogo futuro encontrado para "${data.nome_buscado || nome}". A API pode estar desatualizada.`)
      }

      let msg = `⚽ *Próximos jogos — ${data.nome_buscado || nome}*\n\n`

      for (const jogo of jogos) {
        const liga     = LIGAS[jogo.liga] || jogo.liga || ''
        const data_fmt = formatarData(jogo.data)

        msg += `🕐 *${jogo.nome}*\n`
        msg += `📅 ${data_fmt}\n`
        if (jogo.estadio) msg += `🏟 ${jogo.estadio}${jogo.cidade ? `, ${jogo.cidade}` : ''}\n`
        if (liga)         msg += `🏆 ${liga}\n`
        msg += '\n'
      }

      await ctx.reply(msg.trim())
      await ctx.react('✅')
    } catch (e) {
      await ctx.react('❌')
      ctx.reply(`❌ Erro ao buscar os jogos: _${e.message}_`)
    }
  },
}
