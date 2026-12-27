import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
import axios from "axios";
import { TOKEN_CP } from '../../config/tokens.js';
const TOKEN = TOKEN_CP;

let sharp
try { sharp = require('sharp') } catch { sharp = null }


const CORES = {
  preto:      '000000',
  branco:     'ffffff',
  branco:     'ffffff',
  cinza:      '808080',
  vermelho:   'ff0000',
  rosa:       'ff69b4',
  roxo:       '800080',
  lilas:      'da70d6',
  azul:       '0000ff',
  'azul claro': '00bfff',
  verde:      '008000',
  'verde limao': '7fff00',
  amarelo:    'ffff00',
  laranja:    'ffa500',
  marrom:     '8b4513',
  dourado:    'ffd700',
  prata:      'c0c0c0',
  ciano:      '00ffff',
  salmon:     'fa8072',
  bege:       'f5f5dc',
}

function resolverCor(str) {
  if (!str) return null
  const lower = str.toLowerCase()
  if (CORES[lower]) return CORES[lower]
  if (/^[0-9a-fA-F]{6}$/.test(str)) return str
  return null
}

function listarCores() {
  return Object.entries(CORES)
    .map(([nome]) => `• ${nome}`)
    .join('\n')
}

export default {
  nome:      'brat2',
  aliases:   [],
  desc:      'Gera figurinha estilo brat v2 🩷',
  categoria: 'geral',

  async executar(ctx) {
    const rawText = ctx.args.join(' ').trim()

    if (!rawText) {
      return ctx.reply(
        `🩷 *Como usar o brat2:*\n\n` +
        `▸ \`${ctx.prefixo}brat2 <texto>\`\n` +
        `▸ \`${ctx.prefixo}brat2 <texto> <cor do bg> <cor do texto>\`\n\n` +
        `*Exemplos:*\n` +
        `▸ \`${ctx.prefixo}brat2 oi delicia\`\n` +
        `▸ \`${ctx.prefixo}brat2 oi delicia rosa branco\`\n` +
        `▸ \`${ctx.prefixo}brat2 oi delicia roxo amarelo\`\n` +
        `▸ ou hex: \`${ctx.prefixo}brat2 oi delicia ff0080 ffffff\`\n\n` +
        `*🎨 Cores disponíveis:*\n${listarCores()}`
      )
    }

    await ctx.react('⏳')

    try {
      const parts = rawText.split(' ')
      let bgColor   = null
      let textColor = null

      // Tenta resolver os 2 últimos args como cor
      if (parts.length >= 2) {
        const c1 = resolverCor(parts[parts.length - 1])
        if (c1) {
          textColor = c1
          parts.pop()

          if (parts.length >= 2) {
            const c2 = resolverCor(parts[parts.length - 1])
            if (c2) {
              bgColor = c2
              parts.pop()
            }
          }
        }
      }

      // Tenta também 2 palavras como cor (ex: "azul claro")
      if (!textColor && parts.length >= 3) {
        const duasUltimas = parts.slice(-2).join(' ')
        const c1 = resolverCor(duasUltimas)
        if (c1) {
          textColor = c1
          parts.splice(-2)
          if (parts.length >= 3) {
            const duasAntes = parts.slice(-2).join(' ')
            const c2 = resolverCor(duasAntes)
            if (c2) {
              bgColor = c2
              parts.splice(-2)
            }
          }
        }
      }

      const finalText = parts.join(' ').trim()
      if (!finalText) {
        return ctx.reply(`❌ Texto inválido. Use: ${ctx.prefixo}brat2 <texto>`)
      }

      let url = `https://api.cloudpaniel.com.br/api/cloud/m/brat-v2?text=${encodeURIComponent(finalText)}&Token=${TOKEN}`
      if (bgColor)   url += `&bg=${bgColor}`
      if (textColor) url += `&color=${textColor}`

      const { data } = await axios.get(url, { responseType: 'arraybuffer', timeout: 30000 })
      const pngBuffer = Buffer.from(data)

      if (!pngBuffer || pngBuffer.length < 100) {
        await ctx.react('❌')
        return ctx.reply('❌ API retornou imagem vazia. Tenta de novo.')
      }

      // Converte PNG → WebP pra mandar como figurinha
      const webpBuffer = await sharp(pngBuffer)
        .resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .webp({ quality: 90 })
        .toBuffer()

      await ctx.conn.sendMessage(ctx.jid, {
        sticker:  webpBuffer,
        mimetype: 'image/webp',
      }, { quoted: ctx.msg })

      await ctx.react('✅')
    } catch (e) {
      await ctx.react('❌')
      ctx.reply(`❌ Erro ao gerar brat v2: _${e.message}_`)
    }
  },
}
