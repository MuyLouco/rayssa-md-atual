import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
import axios from "axios";
import { TOKEN_CP } from '../../config/tokens.js';
const TOKEN = TOKEN_CP;

let sharp
try { sharp = require('sharp') } catch { sharp = null }

// Delay uniforme aplicado em TODOS os frames (ms)
const FRAME_DELAY = 600

// Teto de frames que a gente realmente decodifica/renderiza.
// Texto tipo "reveal" na API pode devolver GIFs com dezenas/centenas
// de frames — nesse caso o canvas empilhado (frameSize × nFrames)
// estoura os 16383px máximos do WebP e o sharp quebra com
// "Processed image is too large for the WebP format", mesmo já
// encolhendo o frameSize até o mínimo. A correção real é limitar
// quantos frames a gente lê JÁ na decodificação (via `pages` do
// sharp), não só espremer os pixels.
const MAX_FRAMES = 40

// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/vip/brat.js
//   MODO DEBUG: em vez de só mostrar "erro genérico", o
//   comando agora inspeciona a resposta crua da API
//   (status HTTP, content-type, magic bytes, corpo) pra
//   revelar EXATAMENTE o que está errado — parâmetro
//   inválido, token, formato de resposta, sharp ausente etc.
// ════════════════════════════════════════════════════════

// ── Detecta o tipo real do buffer pelos magic bytes ──────
// (não confia cegamente no Content-Type do header)
function detectarTipoBuffer(buf) {
  if (!buf || buf.length < 4) return 'vazio/curto demais'
  const hex = buf.subarray(0, 12).toString('hex')
  if (hex.startsWith('47494638'))       return 'gif'
  if (hex.startsWith('89504e47'))       return 'png'
  if (hex.startsWith('ffd8ff'))         return 'jpeg'
  if (hex.startsWith('52494646') && buf.subarray(8, 12).toString('ascii') === 'WEBP') return 'webp'
  const inicioTexto = buf.subarray(0, 40).toString('utf8').trim()
  if (inicioTexto.startsWith('{') || inicioTexto.startsWith('['))  return 'json (provável erro da API)'
  if (inicioTexto.startsWith('<'))                                  return 'html (provável página de erro/proxy)'
  return 'binário desconhecido'
}

function montarDebug({ url, status, headers, tipo, tamanho, amostra, erroExtra }) {
  return (
    `╭━━━ 🩷 𝐁𝐑𝐀𝐓 • 𝐃𝐄𝐁𝐔𝐆\n` +
    `│\n` +
    `├› 🔗 *URL chamada:*\n` +
    `├›   ${url.replace(TOKEN, '***TOKEN***')}\n` +
    `│\n` +
    `├› 📡 Status HTTP: *${status ?? '—'}*\n` +
    `├› 📦 Content-Type: *${headers?.['content-type'] || '—'}*\n` +
    `├› 🧬 Tipo real (magic bytes): *${tipo}*\n` +
    `├› 📏 Tamanho: *${tamanho ?? 0} bytes*\n` +
    (amostra ? `│\n├› 📄 *Amostra do corpo recebido:*\n├›   ${amostra}\n` : '') +
    (erroExtra ? `│\n├› ⚠️ *Erro:* ${erroExtra}\n` : '') +
    `│\n` +
    `├› 💡 Use essas informações pra ajustar os\n` +
    `├› parâmetros da URL (text/isAnimated/delay/Token)\n` +
    `├› ou confirmar com o provedor da API o formato\n` +
    `├› correto de resposta esperado.\n` +
    `│\n` +
    `╰› 🩷 Rayssa MD`
  )
}

export default {
  nome:      'brat',
  aliases:   [],
  desc:      'Gera figurinha estilo brat 🩷',
  categoria: 'geral',

  async executar(ctx) {
    const text = ctx.args.join(' ').trim()
    if (!text) return ctx.reply(`❌ Use: ${ctx.prefixo}brat <texto>`)

    if (!sharp) {
      await ctx.react('❌')
      return ctx.reply(
        `╭━━━ 🩷 𝐁𝐑𝐀𝐓 • 𝐃𝐄𝐁𝐔𝐆\n│\n` +
        `├› ⚠️ O pacote *sharp* não está instalado/carregado\n` +
        `├› neste ambiente (require('sharp') falhou).\n│\n` +
        `├› Rode \`npm i sharp\` na raiz do bot (onde fica\n` +
        `├› o package.json do processo) e reinicie o bot.\n│\n` +
        `╰› 🩷 Rayssa MD`
      )
    }

    await ctx.react('⏳')

    const url = `https://api.cloudpaniel.com.br/api/cloud/m/brat?text=${encodeURIComponent(text)}&isAnimated=true&delay=${FRAME_DELAY}&Token=${TOKEN}`

    // ── 1) Chamada HTTP — captura QUALQUER status (não lança em 4xx/5xx) ──
    let resp
    try {
      resp = await axios.get(url, {
        responseType:  'arraybuffer',
        timeout:       30000,
        validateStatus: () => true, // deixa a gente inspecionar em vez de cair direto no catch
      })
    } catch (e) {
      await ctx.react('❌')
      return ctx.reply(montarDebug({
        url,
        status:   e.response?.status,
        headers:  e.response?.headers,
        tipo:     'requisição não completou',
        tamanho:  e.response?.data?.length,
        erroExtra: `${e.code ? `[${e.code}] ` : ''}${e.message}`,
      }))
    }

    const gifBuffer     = Buffer.from(resp.data || [])
    const tipoDetectado = detectarTipoBuffer(gifBuffer)

    // ── 2) Resposta não é uma imagem animada válida → debug em vez de crash ──
    const statusOk = resp.status >= 200 && resp.status < 300
    const pareceImagem = tipoDetectado === 'gif' || tipoDetectado === 'png' || tipoDetectado === 'webp' || tipoDetectado === 'jpeg'

    if (!statusOk || !pareceImagem || gifBuffer.length < 100) {
      await ctx.react('❌')
      let amostra = ''
      try { amostra = gifBuffer.subarray(0, 300).toString('utf8').replace(/\s+/g, ' ').trim() } catch {}
      return ctx.reply(montarDebug({
        url,
        status:  resp.status,
        headers: resp.headers,
        tipo:    tipoDetectado,
        tamanho: gifBuffer.length,
        amostra,
      }))
    }

    // ── 3) Temos uma imagem válida → processa normalmente ──
    try {
      // Extrai cada frame individualmente pra zerar os delays originais do GIF
      // (a API entrega o 1º frame com delay enorme e os outros piscando)
      const metaTotal = await sharp(gifBuffer, { pages: -1 }).metadata()
      const nFramesTotal = metaTotal.pages || 1

      // ⚠️ CORREÇÃO (v5 — definitiva, testada de verdade com GIF sintético
      // de 51 frames antes de mandar):
      //
      // 1) O `height` do resize pra imagem animada, nesta versão do sharp,
      //    é o tamanho DE CADA PÁGINA — não o canvas total empilhado. As
      //    versões anteriores (v2/v3) multiplicavam por `nFrames` achando
      //    que era o total, e o sharp multiplicava DE NOVO por dentro,
      //    dando uma altura ao quadrado gigantesca → sempre estourava o
      //    WebP, não importava quanto o frameSize ou o MAX_FRAMES encolhesse.
      //    Corrigido: `height: frameSize` (sem multiplicar).
      //
      // 2) Pra reconstruir o WebP animado a partir do buffer raw, o
      //    `pageHeight` PRECISA ir dentro do objeto `raw: {}` — não solto
      //    no construtor do sharp, nem como opção do `.webp()`. Sem isso o
      //    sharp trata o buffer como uma imagem estática enorme (sem erro,
      //    mas também sem animação nenhuma). Testei as 3 variações antes
      //    de achar essa — só a `raw.pageHeight` realmente ativa
      //    `pages`/`delay` no resultado final.
      const nFrames = Math.min(nFramesTotal, MAX_FRAMES)

      const WEBP_MAX_DIM  = 16383
      const WEBP_SAFE_DIM = Math.floor(WEBP_MAX_DIM * 0.9) // margem de segurança
      let frameSize = 512
      if (nFrames * frameSize > WEBP_SAFE_DIM) {
        frameSize = Math.max(64, Math.floor(WEBP_SAFE_DIM / nFrames))
      }

      // Lê só os `nFrames` primeiros frames e resolve cada um pro tamanho
      // final (height é POR FRAME aqui, não total)
      const { data: rawData, info } = await sharp(gifBuffer, { pages: nFrames })
        .resize({ width: frameSize, height: frameSize, fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
        .ensureAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true })

      // Recompõe como WebP animado com delay uniforme em todos os frames.
      // `pageHeight` DENTRO de `raw` é o que diz pro sharp "isso aqui é um
      // toilet-roll de vários frames empilhados", não uma imagem única.
      const delays = Array.from({ length: nFrames }, () => FRAME_DELAY)

      const webpBuffer = await sharp(rawData, {
        raw: {
          width:      info.width,
          height:     info.height,
          channels:   info.channels,
          pageHeight: frameSize,
        },
      })
        .webp({ quality: 80, delay: delays, loop: 0 })
        .toBuffer()

      await ctx.conn.sendMessage(ctx.jid, {
        sticker:    webpBuffer,
        mimetype:   'image/webp',
        isAnimated: true,   // ⚠️ sem isso o WhatsApp trata o WebP como
                            // estático e renderiza os frames todos
                            // sobrepostos/rasgados (era exatamente o
                            // padrão de "cerdas" que apareceu no print)
        width:      frameSize,
        height:     frameSize,
      }, { quoted: ctx.msg })

      await ctx.react('✅')
    } catch (e) {
      await ctx.react('❌')
      return ctx.reply(montarDebug({
        url,
        status:  resp.status,
        headers: resp.headers,
        tipo:    tipoDetectado,
        tamanho: gifBuffer.length,
        erroExtra: `Falha ao processar imagem com sharp: ${e.message}`,
      }))
    }
  },
}
