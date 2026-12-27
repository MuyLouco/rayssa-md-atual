import axios from "axios";
import { TOKEN_CP } from '../../../config/tokens.js';
const TOKEN = TOKEN_CP;


// IDs de ligas conhecidas pra facilitar o uso
const LIGAS_ID = {
  'brasileirao':  '4332',
  'seriea':       '4332',
  'serieb':       '4333',
  'libertadores': '4480',
  'premier':      '4480',
  'laliga':       '4335',
  'bundesliga':   '4331',
  'seriea-it':    '4332',
  'ligue1':       '4334',
}

export default {
  nome:      'classificacao',
  aliases:   ['tabela', 'classif'],
  desc:      'Classificação de uma liga de futebol 📊',
  categoria: 'geral',

  async executar(ctx) {
    const ligaArg    = ctx.args[0] || '4332'
    const temporada  = ctx.args[1] || new Date().getFullYear().toString()
    const ligaId     = LIGAS_ID[ligaArg.toLowerCase()] || ligaArg

    await ctx.react('⏳')

    try {
      const url = `https://api.cloudpaniel.com.br/api/noticias/futebol/classificacao?liga=${encodeURIComponent(ligaId)}&temporada=${encodeURIComponent(temporada)}&Token=${TOKEN}`
      const { data } = await axios.get(url, { timeout: 30000 })

      if (!data.ok) {
        await ctx.react('❌')
        return ctx.reply('❌ Erro ao buscar classificação. Verifique os parâmetros.')
      }

      if (!data.classificacao || data.classificacao.length === 0) {
        await ctx.react('❌')
        return ctx.reply('⚠️ Nenhuma classificação encontrada para esta liga/temporada.')
      }

      let msg = `🏆 *Classificação — Temporada ${data.temporada || temporada}*\n\n`

      for (const t of data.classificacao) {
        // Emoji por posição
        let pos
        if      (t.pos === 1) pos = '🥇'
        else if (t.pos === 2) pos = '🥈'
        else if (t.pos === 3) pos = '🥉'
        else                  pos = `${t.pos}°`

        msg += `${pos} *${t.time}*\n`
        msg += `   Pts: *${t.pontos}* | J: ${t.jogos} | V: ${t.vitorias} E: ${t.empates} D: ${t.derrotas}\n`
        msg += `   ⚽ GP: ${t.gols_pro} GC: ${t.gols_contra} SG: ${t.saldo >= 0 ? '+' : ''}${t.saldo}\n\n`
      }

      await ctx.reply(msg.trim())
      await ctx.react('✅')
    } catch (e) {
      await ctx.react('❌')
      ctx.reply(`❌ Erro ao buscar classificação: _${e.message}_`)
    }
  },
}
