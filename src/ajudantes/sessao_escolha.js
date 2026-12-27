import { logger } from "../ferramentas/logger.js";
import { botoesAtivos } from "./botoes.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — ajudantes/sessao_escolha.js
// ════════════════════════════════════════════════════════

const _sessoes = new Map()
const TEMPO_PADRAO_MS = 2 * 60_000

function criarSessao(ctx, { id, opcoes, callback, tempoMs = TEMPO_PADRAO_MS }) {
  const chave = `${id}:${ctx.jid}:${ctx.autorNumber}`
  const anterior = _sessoes.get(chave)
  if (anterior) clearTimeout(anterior.timer)
  const timer = setTimeout(() => _sessoes.delete(chave), tempoMs)
  _sessoes.set(chave, { opcoes, callback, timer, id })
  return chave
}

function removerSessao(ctx, id) {
  const chave = `${id}:${ctx.jid}:${ctx.autorNumber}`
  const s = _sessoes.get(chave)
  if (s) { clearTimeout(s.timer); _sessoes.delete(chave) }
}

async function interceptarSessoes(ctx) {
  const texto = (ctx.texto || ctx.body || '').trim()
  if (!texto) return false
  const num = parseInt(texto, 10)
  if (isNaN(num) || String(num) !== texto) return false

  for (const [chave, sessao] of _sessoes) {
    const partes   = chave.split(':')
    const autorPart = partes[partes.length - 1]
    const idPart    = partes[0]
    if (autorPart !== ctx.autorNumber) continue
    if (!chave.includes(ctx.jid))     continue

    const { opcoes, callback, timer } = sessao

    if (num < 1 || num > opcoes.length) {
      await ctx.reply(`🩷 Digite um número de *1* a *${opcoes.length}*.`).catch(() => {})
      return true
    }

    clearTimeout(timer)
    _sessoes.delete(chave)

    try { await callback(ctx, opcoes[num - 1], num - 1) }
    catch (e) { logger.error(`[SESSAO:${idPart}] ${e.message}`) }
    return true
  }
  return false
}

function ehIOS(ctx) {
  const d = String(ctx.dispositivo || '')
  return /iphone|ios/i.test(d) || d === 'iPhone 🍎'
}

function modoTexto(ctx) {
  return ehIOS(ctx) || !botoesAtivos()
}

/**
 * Menu numérico limpo — sem desc embaixo de cada item.
 * Suporte a secoes: [{ titulo, itens:[{label,valor}] }]
 * ou opcoes simples: [{label, desc?}]
 */
async function enviarMenuNumerico(ctx, opts) {
  const {
    titulo  = 'MENU',
    emoji   = '🩷',
    header  = null,
    opcoes  = [],   // lista plana de {label} — sem desc aqui
    secoes  = null, // [{titulo, itens:[{label}]}] — opcional, agrupa com ┣━━━
    tempo   = 120,
  } = opts

  const linhas = [`╭━━━ ${emoji} *${titulo}*`]
  if (header) linhas.push(`├› ${header}`, `│`)

  if (secoes) {
    // Com seções — numera globalmente
    let n = 1
    for (const sec of secoes) {
      linhas.push(`┣━━━ *${sec.titulo}*`)
      for (const it of sec.itens) {
        linhas.push(`├› *${n++}.* ${it.label}`)
      }
      linhas.push(`│`)
    }
  } else {
    // Lista plana — sem desc
    for (let i = 0; i < opcoes.length; i++) {
      const op = opcoes[i]
      const label = typeof op === 'string' ? op : op.label
      linhas.push(`├› *${i + 1}.* ${label}`)
    }
    linhas.push(`│`)
  }

  linhas.push(`├› _Digite o número (${tempo}s)_`)
  linhas.push(`╰› 🩷 Rayssa MD`)

  await ctx.reply(linhas.join('\n'))
}

export { criarSessao, removerSessao, interceptarSessoes, ehIOS, modoTexto, enviarMenuNumerico };