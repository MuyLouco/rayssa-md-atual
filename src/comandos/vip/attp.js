import axios from "axios";
import { TOKEN_CP } from '../../config/tokens.js';
const TOKEN = TOKEN_CP;


const ROTAS = [
  { rota: '/api/figurinhas/attp',              temColors: true  },
  { rota: '/api/figurinhas/attp/opensans',     temColors: false },
  { rota: '/api/figurinhas/attp/bold',         temColors: false },
  { rota: '/api/figurinhas/attp/black',        temColors: false },
  { rota: '/api/figurinhas/attp/roboto',       temColors: false },
  { rota: '/api/figurinhas/attp/bitcountgrid', temColors: false },
  { rota: '/api/figurinhas/attp/playfair',     temColors: false },
  { rota: '/api/figurinhas/attp/playwriter',   temColors: false },
  { rota: '/api/figurinhas/attp/iphone',       temColors: false },
  { rota: '/api/figurinhas/attp/anton',        temColors: false },
  { rota: '/api/figurinhas/attp/bebas',        temColors: false },
  { rota: '/api/figurinhas/attp/pacifico',     temColors: false },
  { rota: '/api/figurinhas/attp/lobster',      temColors: false },
  { rota: '/api/figurinhas/attp/dancing',      temColors: false },
  { rota: '/api/figurinhas/attp/caveat',       temColors: false },
  { rota: '/api/figurinhas/attp/pressstart',   temColors: false },
]

const CORES = {
  preto:    '000000', branco:   'ffffff', cinza:    '808080',
  vermelho: 'ff0000', rosa:     'ff69b4', roxo:     '800080',
  lilas:    'da70d6', azul:     '0000ff', verde:    '008000',
  amarelo:  'ffff00', laranja:  'ffa500', dourado:  'ffd700',
  ciano:    '00ffff', salmon:   'fa8072', marrom:   '8b4513',
}

function resolverCor(str) {
  if (!str) return null
  const lower = str.toLowerCase()
  if (CORES[lower]) return CORES[lower]
  if (/^[0-9a-fA-F]{6}$/.test(str)) return str
  return null
}

export default {
  nome:      'attp',
  aliases:   ['attp2','attp3','attp4','attp5','attp6','attp7','attp8',
               'attp9','attp10','attp11','attp12','attp13','attp14','attp15','attp16'],
  desc:      'Gera figurinha ATTP com texto 🎨',
  categoria: 'geral',

  async executar(ctx) {
    try {
      const allArgs = [...ctx.args]
      let cor = null

      if (allArgs.length >= 2) {
        const c = resolverCor(allArgs[allArgs.length - 1])
        if (c) { cor = c; allArgs.pop() }
      }

      const text = allArgs.join(' ').trim()
      if (!text) return ctx.reply(
        `❌ Use: ${ctx.prefixo}${ctx.comandoNome} <texto> [cor]\n\n` +
        `*Exemplos:*\n` +
        `▸ \`${ctx.prefixo}${ctx.comandoNome} oi delicia\` — gradiente\n` +
        `▸ \`${ctx.prefixo}${ctx.comandoNome} oi delicia rosa\` — cor sólida\n` +
        `▸ \`${ctx.prefixo}${ctx.comandoNome} oi delicia ff0080\` — hex\n\n` +
        `*🎨 Cores:* preto, branco, cinza, vermelho, rosa, roxo, lilas, azul, verde, amarelo, laranja, dourado, ciano, salmon, marrom`
      )

      await ctx.react('⏳')

      const match  = ctx.comandoNome.match(/^attp(\d*)$/)
      const num    = match ? (parseInt(match[1]) || 1) : 1
      const idx    = Math.min(num - 1, ROTAS.length - 1)
      const config = ROTAS[idx]

      const effect = cor ? 'solid' : 'gradient'
      const colors = cor ? `#${cor},#${cor}` : '#ff0000,#00ff00,#0000ff'

      let url = `https://api.cloudpaniel.com.br${config.rota}?text=${encodeURIComponent(text)}&effect=${effect}&Token=${TOKEN}`
      if (config.temColors || cor) url += `&colors=${encodeURIComponent(colors)}`

      const { data, headers } = await axios.get(url, { responseType: 'arraybuffer', timeout: 30000 })
      const buf = Buffer.from(data)

      if (!buf || buf.length < 100) {
        await ctx.react('❌')
        return ctx.reply('❌ API retornou imagem vazia. Tenta de novo.')
      }

      await ctx.conn.sendMessage(ctx.jid, {
        sticker:  buf,
        mimetype: headers['content-type'] || 'image/webp',
      }, { quoted: ctx.msg })

      await ctx.react('✅')
    } catch (e) {
      await ctx.react('❌')
      ctx.reply(`❌ Erro ao gerar ATTP: _${e.message}_`)
    }
  },
}
