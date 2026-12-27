import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import https from "node:https";


/**
 * ══════════════════════════════════════════════════════
 *  RAYSSA MD — comandos/geral/utils/cotacao.js
 *  Cotações em tempo real via AwesomeAPI (grátis, sem key)
 *  Uso: !dolar | !euro | !btc | !cotacao
 * ══════════════════════════════════════════════════════
 */

function getJSON(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { timeout: 10000 }, (res) => {
      const chunks = []
      res.on('data', c => chunks.push(c))
      res.on('end', () => {
        try { resolve(JSON.parse(Buffer.concat(chunks).toString())) }
        catch { reject(new Error('Resposta inválida da API')) }
      })
      res.on('error', reject)
    }).on('error', reject)
  })
}

function fmt(val) {
  return parseFloat(val).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

function variacao(pct) {
  const n = parseFloat(pct)
  if (isNaN(n)) return ''
  const seta = n >= 0 ? '📈' : '📉'
  const sinal = n >= 0 ? '+' : ''
  return `${seta} ${sinal}${n.toFixed(2)}%`
}

export default {
  nome:    'cotacao',
  aliases: ['dolar', 'euro', 'btc', 'bitcoin', 'moeda'],
  desc:    'Cotações em tempo real (USD, EUR, BTC) 💵',

  async executar(ctx) {
    await ctx.react('⏳')

    try {
      const data = await getJSON(
        'https://economia.awesomeapi.com.br/last/USD-BRL,EUR-BRL,BTC-BRL'
      )

      const usd = data.USDBRL
      const eur = data.EURBRL
      const btc = data.BTCBRL

      const agora = new Date().toLocaleString('pt-BR', {
        timeZone: 'America/Sao_Paulo',
        hour: '2-digit', minute: '2-digit', day: '2-digit',
        month: '2-digit', year: 'numeric',
      })

      const msg = [
        `╭── 💵 *COTAÇÕES* ┣━━━━━━━━━━━━━━`,
        `┃`,
        `├› 🇺🇸 *Dólar (USD)*`,
        `├› R$ ${fmt(usd.bid)}   ${variacao(usd.pctChange)}`,
        `┃`,
        `├› 🇪🇺 *Euro (EUR)*`,
        `├› R$ ${fmt(eur.bid)}   ${variacao(eur.pctChange)}`,
        `┃`,
        `├› ₿ *Bitcoin (BTC)*`,
        `├› R$ ${fmt(btc.bid)}`,
        `├› ${variacao(btc.pctChange)}`,
        `┃`,
        `├› 🕒 ${agora}`,
        `╰┣━━━━━━━━━━━━━━`,
      ].join('\n')

      await ctx.reply(__rmd_wrap(msg))
      await ctx.react('✅')
    } catch (e) {
      console.error('[COTACAO]', e)
      await ctx.react('❌')
      ctx.reply(__rmd_wrap('🩷 Não consegui buscar as cotações agora. Tente de novo.'))
    }
  },
}
