import http from "node:http";
import https from "node:https";

/**
 * RAYSSA MD — ttk2.js
 * Baixa o ÁUDIO de um TikTok a partir do link.
 */

import { limparMsgQuoted } from '../../../ajudantes/rayssa_brand.js';

const API_URL = () => process.env.MUYLOUCO_API_URL || 'http://localhost:3001'
const API_KEY = () => process.env.MUYLOUCO_API_KEY || 'muyloucoapi'

function chamarAPI(endpoint, timeoutMs = 120_000) {
  return new Promise((resolve, reject) => {
    const base    = API_URL()
    const sep     = endpoint.includes('?') ? '&' : '?'
    const fullUrl = `${base}${endpoint}${sep}apikey=${API_KEY()}`
    const lib     = fullUrl.startsWith('https') ? https : http
    const req = lib.get(fullUrl, { timeout: timeoutMs }, (res) => {
      const chunks = []
      res.on('data', c => chunks.push(c))
      res.on('end', () => {
        if (res.statusCode !== 200) return reject(new Error(`HTTP ${res.statusCode}`))
        resolve({ buffer: Buffer.concat(chunks), headers: res.headers })
      })
      res.on('error', reject)
    })
    req.on('error', reject)
    req.on('timeout', () => { req.destroy(); reject(new Error('Timeout')) })
  })
}

async function baixarAudioTiktok(ctx, url) {
  const { buffer, headers } = await chamarAPI(`/api/tiktok?url=${encodeURIComponent(url)}&audio=1`)
  const autor  = headers['x-autor']  || ''
  const musica = headers['x-musica'] ? decodeURIComponent(headers['x-musica']) : ''

  const legenda = [
    `╭━━━ 🎵 𝐓𝐈𝐊𝐓𝐎𝐊 • Á𝐔𝐃𝐈𝐎`,
    autor  ? `├› 👤 @${autor}`            : null,
    musica ? `├› 🎶 ${musica.slice(0, 50)}` : null,
    `│`,
    `╰› 🩷 Rayssa MD`,
  ].filter(Boolean).join('\n')

  await ctx.conn.sendMessage(ctx.from, {
    audio:    buffer,
    mimetype: 'audio/mpeg',
    fileName: `tiktok_${Date.now()}.mp3`,
    ptt:      false,
    caption:  legenda,
  }, { quoted: limparMsgQuoted(ctx.msg) })
}

export default {
  nome:      'ttk2',
  aliases:   ['tiktokmp3', 'ttkaudio', 'ttkmp3'],
  desc:      'Baixa o áudio de um TikTok 🎵',
  categoria: 'geral',
  baixarAudioTiktok,

  async executar(ctx) {
    const url = ctx.args[0]?.trim()
    if (!url || !/tiktok/i.test(url)) return ctx.reply(
      `╭━━━ 🎵 𝐓𝐓𝐊𝟐\n│\n` +
      `├› Cole o link do TikTok:\n` +
      `├› ${ctx.prefixo}ttk2 <link>\n│\n` +
      `╰› 🩷 Rayssa MD`
    )

    await ctx.react('⏳')
    try {
      await baixarAudioTiktok(ctx, url)
      await ctx.react('✅')
    } catch (e) {
      await ctx.react('❌')
      ctx.reply(
        `╭━━━ 🎵 𝐓𝐓𝐊𝟐\n│\n` +
        `├› ❌ Não consegui baixar o áudio.\n` +
        `├› _${e.message}_\n│\n` +
        `╰› 🩷 Rayssa MD`
      )
    }
  },
}
