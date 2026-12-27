import axios from "axios";
import { TOKEN_CP } from '../../../config/tokens.js';
const TOKEN = TOKEN_CP;

// ════════════════════════════════════════════════════════
//   RAYSSA MD — geral/extras/ftgato.js
//   Foto aleatória de gatinho 🐱
// ════════════════════════════════════════════════════════


export default {
  nome:    'ftgato',
  aliases: ['gatinho', 'gato'],
  desc:    'Foto aleatória de um gatinho 🐱',
  categoria: 'geral',

  async executar(ctx) {
    await ctx.react('🐱')

    try {
      const { data } = await axios.get(
        `https://api.cloudpaniel.com.br/api/cloud/r/cats?Token=${TOKEN}`,
        { timeout: 30000 }
      )

      if (!data.ok) {
        await ctx.react('❌')
        return ctx.reply(`❌ Erro ao buscar foto do gato: _${data.error || 'Erro desconhecido'}_`)
      }

      await ctx.conn.sendMessage(ctx.jid, {
        image:   { url: data.download_url },
        caption: `🐱 *Gatinho fofo!*\n\n_© Muylouco Labs · Rayssa MD 🩷_`,
      }, { quoted: ctx.msg })

      await ctx.react('✅')
    } catch (e) {
      await ctx.react('❌')
      ctx.reply(`❌ Erro ao processar: _${e.message}_`)
    }
  },
}
