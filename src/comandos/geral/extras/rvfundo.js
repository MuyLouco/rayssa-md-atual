import axios from "axios";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — geral/extras/rvfundo.js
//   Remove o fundo de uma imagem via CloudPaniel 🖼️
//   Uso: envie/cite uma imagem OU passe um link como arg
// ════════════════════════════════════════════════════════

import { obterUrlImagem } from '../../../sistemas/uploadImagem.js';
import { TOKEN_CP } from '../../../config/tokens.js';
const TOKEN = TOKEN_CP;


export default {
  nome:    'rvfundo',
  aliases: ['removerfundo', 'removebg', 'bgremove', 'semfundo'],
  desc:    'Remove o fundo de uma imagem 🖼️',
  categoria: 'geral',

  async executar(ctx) {
    await ctx.react('⏳')

    try {
      // Obtém URL da imagem (arg, mensagem ou citação)
      let imageUrl
      try {
        imageUrl = await obterUrlImagem(ctx)
      } catch (e) {
        await ctx.react('❌')
        return ctx.reply(
          `❌ ${e.message}\n\n` +
          `Exemplos de uso:\n` +
          `• Cite uma imagem e use \`${ctx.prefixo}rvfundo\`\n` +
          `• \`${ctx.prefixo}rvfundo https://link-da-imagem.jpg\``
        )
      }

      const apiUrl = `https://api.cloudpaniel.com.br/api/extras/remover-fundo?url=${encodeURIComponent(imageUrl)}&Token=${TOKEN}`

      const { data } = await axios.get(apiUrl, { timeout: 60000 })

      if (!data.ok) {
        await ctx.react('❌')
        return ctx.reply(`❌ Erro na API: _${data.message || 'Falha ao remover fundo'}_`)
      }

      if (!data.download_url) {
        await ctx.react('❌')
        return ctx.reply('❌ Não foi possível obter a imagem processada.')
      }

      await ctx.conn.sendMessage(ctx.jid, {
        image:   { url: data.download_url },
        caption: `✅ *Fundo removido com sucesso!*\n\n_© Muylouco Labs · Rayssa MD 🩷_`,
      }, { quoted: ctx.msg })

      await ctx.react('✅')
    } catch (e) {
      await ctx.react('❌')
      ctx.reply(`❌ Erro ao processar: _${e.message}_`)
    }
  },
}
