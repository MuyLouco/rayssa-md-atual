import axios from "axios";
import { TOKEN_CP } from '../../../config/tokens.js';
const TOKEN = TOKEN_CP;


const LIGAS = {
  'Brazilian Serie A':          'Brasileirão Série A',
  'Brazilian Serie B':          'Brasileirão Série B',
  'Brazilian Serie C':          'Brasileirão Série C',
  'Brazilian Serie D':          'Brasileirão Série D',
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

const PAISES = {
  'Brazil': 'Brasil', 'Argentina': 'Argentina', 'England': 'Inglaterra',
  'Spain': 'Espanha', 'Germany': 'Alemanha', 'Italy': 'Itália',
  'France': 'França', 'Portugal': 'Portugal', 'Netherlands': 'Holanda',
  'Uruguay': 'Uruguai', 'Colombia': 'Colômbia', 'Chile': 'Chile',
  'Mexico': 'México', 'USA': 'EUA', 'Japan': 'Japão',
}

const POSICAO_LIGAS = {
  'Brazilian Serie A':      'Brasileirão Série A',
  'Brazilian Serie B':      'Brasileirão Série B',
  'Brazilian Serie C':      'Brasileirão Série C',
  'English Premier League': 'Premier League',
  'Spanish La Liga':        'La Liga',
  'German Bundesliga':      'Bundesliga',
  'Italian Serie A':        'Serie A',
  'French Ligue 1':         'Ligue 1',
  'UEFA Champions League':  'Champions League',
  'UEFA Europa League':     'Europa League',
}

function traduzirPosicao(pos) {
  if (!pos) return null
  return pos.replace(/(\d+)(st|nd|rd|th)\s+in\s+(.+)/, (_, num, _suf, liga) => {
    const ligaTrad = POSICAO_LIGAS[liga.trim()] || liga.trim()
    return `${num}° no ${ligaTrad}`
  })
}

function traduzirRecorde(rec) {
  if (!rec) return null
  const partes = rec.split('-')
  if (partes.length === 3) return `${partes[0]}V ${partes[1]}E ${partes[2]}D`
  return rec
}

export default {
  nome:      'time',
  aliases:   ['club'],
  desc:      'Busca informações de um time de futebol ⚽',
  categoria: 'geral',

  async executar(ctx) {
    const nome = ctx.args.join(' ').trim()
    if (!nome) return ctx.reply('❌ Por favor, informe o nome do time.')

    await ctx.react('⏳')

    try {
      const url = `https://api.cloudpaniel.com.br/api/noticias/futebol/time?nome=${encodeURIComponent(nome)}&Token=${TOKEN}`
      const { data } = await axios.get(url, { timeout: 30000 })

      if (!data.ok) {
        await ctx.react('❌')
        return ctx.reply('❌ Não foi possível obter informações do time.')
      }

      if (!data.times || data.times.length === 0) {
        await ctx.react('❌')
        return ctx.reply('❌ Nenhum time encontrado com esse nome.')
      }

      const t = data.times[0]
      const pais    = PAISES[t.pais] || t.pais || 'N/A'
      const liga    = LIGAS[t.liga]  || t.liga  || 'N/A'
      const posicao = traduzirPosicao(t.posicao_liga)
      const recorde = traduzirRecorde(t.record)

      let msg = `⚽ *${t.nome}*`
      if (t.apelido) msg += ` _(${t.apelido})_`
      msg += `\n\n`
      msg += `🌎 País: ${pais}\n`
      msg += `🏆 Liga: ${liga}\n`
      if (posicao)   msg += `📊 Posição: ${posicao}\n`
      if (recorde)   msg += `📈 Campanha: ${recorde}\n`
      if (t.estadio) msg += `🏟 Estádio: ${t.estadio}\n`

      if (t.logo) {
        await ctx.conn.sendMessage(ctx.jid, {
          image:   { url: t.logo },
          caption: msg,
        }, { quoted: ctx.msg })
      } else {
        await ctx.reply(msg)
      }

      await ctx.react('✅')
    } catch (e) {
      await ctx.react('❌')
      ctx.reply(`❌ Erro ao buscar informações do time: _${e.message}_`)
    }
  },
}
