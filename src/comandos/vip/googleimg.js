import axios from "axios";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — vip/googleimg.js
//   Pesquisa imagens no Google via CloudPaniel 🔍
// ════════════════════════════════════════════════════════

import { isVipGrupo } from '../../sistemas/vip.js';
import { TOKEN_CP } from '../../config/tokens.js';
const TOKEN = TOKEN_CP;


export default {
  nome:    'googleimg',
  aliases: ['gimg', 'imagens'],
  desc:    'Pesquisa imagens no Google 🔍',
  categoria: 'vip',

  async executar(ctx) {
    const grupoEhVip = ctx.eGrupo && isVipGrupo(ctx.jid)
    if (!ctx.ePremium && !ctx.eDono && !grupoEhVip)
      return ctx.reply(
        `🩷 Este comando é exclusivo para usuários *💎 VIP* ou grupos VIP.\n` +
        `Use \`${ctx.prefixo}lojaray\` para adquirir um plano.`
      )

    const termo = ctx.args.join(' ').trim()
    if (!termo)
      return ctx.reply(
        `❌ Informe o termo de pesquisa.\n` +
        `Exemplo: \`${ctx.prefixo}googleimg gatinho\``
      )

    await ctx.react('🔍')

    try {
      const query = encodeURIComponent(termo)
      const url   = `https://api.cloudpaniel.com.br/api/cloud/s/googleimg?query=${query}&Token=${TOKEN}`

      const { data } = await axios.get(url, { timeout: 30000 })

      if (!data.status || !data.data || data.data.length === 0) {
        await ctx.react('❌')
        return ctx.reply('❌ Nenhuma imagem encontrada para essa pesquisa.')
      }

      const imgUrl = data.data[0]

      await ctx.conn.sendMessage(ctx.jid, {
        image:   { url: imgUrl },
        caption: `✅ *Google Imagens*\n\n🔍 Busca: *${termo}*`,
      }, { quoted: ctx.msg })

      await ctx.react('✅')
    } catch (e) {
      await ctx.react('❌')
      ctx.reply(`❌ Erro ao buscar imagem: _${e.message}_`)
    }
  },
}
