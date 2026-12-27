import { zoneUploadBuffer } from "../lib/zone.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — sistemas/uploadImagem.js
//   Sobe imagem para CDN temporária da Zone API e retorna link público
//   Usado por comandos que precisam converter imagem → URL
// ════════════════════════════════════════════════════════

import { downloadContentFromMessage } from '../lib/baileys.js';

/**
 * Baixa mídia de uma mensagem do WhatsApp e retorna o buffer.
 * @param {object} mediaMsg  — campo imageMessage | videoMessage | ...
 * @param {string} tipo      — 'image', 'video', 'sticker', etc.
 */
async function baixarMidia(mediaMsg, tipo) {
  const stream = await downloadContentFromMessage(mediaMsg, tipo)
  const chunks = []
  for await (const chunk of stream) chunks.push(chunk)
  const buf = Buffer.concat(chunks)
  if (!buf.length) throw new Error('Mídia vazia.')
  return buf
}

/**
 * Envia o buffer para a API de upload Zone CDN.
 * @param {Buffer} buffer
 * @param {number} retencaoDias  — 1 a 365 (padrão: 30)
 * @returns {string} URL pública da imagem
 */
async function uploadParaCloudpaniel(buffer, retencaoDias = 30) {
  // A CDN da Zone trabalha com expiração curta (minutos), não retenção em dias.
  // Para uso imediato em comandos de edição, 10 minutos são suficientes.
  return zoneUploadBuffer(buffer, Math.min(10, Math.max(1, retencaoDias)), 'imagem.jpg', 'image/jpeg');
}

/**
 * Extrai a imageMessage de um contexto, seja da mensagem
 * principal ou da mensagem citada (quoted).
 * @param {object} ctx  — contexto Rayssa
 * @returns {{ mediaMsg, tipo } | null}
 */
function extrairImagemDoContexto(ctx) {
  // 1. Mensagem citada com imagem
  if (ctx.quotedMsg?.imageMessage) {
    return { mediaMsg: ctx.quotedMsg.imageMessage, tipo: 'image' }
  }
  // 2. Mensagem principal com imagem
  const raw = ctx.msg?.message
  if (raw?.imageMessage) {
    return { mediaMsg: raw.imageMessage, tipo: 'image' }
  }
  // 3. viewOnce com imagem
  const voz = raw?.viewOnceMessageV2?.message?.imageMessage
  if (voz) {
    return { mediaMsg: voz, tipo: 'image' }
  }
  return null
}

/**
 * Fluxo completo: extrai imagem do ctx → baixa → faz upload → retorna URL.
 * Se o ctx já tiver uma URL nos args, usa ela diretamente.
 * @param {object} ctx
 * @returns {string} URL pública
 */
async function obterUrlImagem(ctx) {
  // Se o usuário já forneceu um link como argumento, usa direto
  const argUrl = ctx.args.join(' ').trim()
  if (argUrl && (argUrl.startsWith('http://') || argUrl.startsWith('https://'))) {
    return argUrl
  }

  // Caso contrário, tenta pegar imagem da mensagem / citação
  const resultado = extrairImagemDoContexto(ctx)
  if (!resultado) {
    throw new Error(
      'Envie ou cite uma imagem para usar este comando.\n' +
      'Você também pode passar um link direto como argumento.'
    )
  }

  const buffer = await baixarMidia(resultado.mediaMsg, resultado.tipo)
  const url    = await uploadParaCloudpaniel(buffer)
  return url
}

export { baixarMidia, uploadParaCloudpaniel, extrairImagemDoContexto, obterUrlImagem };