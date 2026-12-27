import { getSaldo, adicionarSaldo, removerSaldo, registrarUsuario, fmtRC } from "../../../sistemas/saldo.js";
import { criarSessao, modoTexto, enviarMenuNumerico } from "../../../ajudantes/sessao_escolha.js";
import { card } from "../../../ajudantes/visual.js";
import { wrapReply } from "../../../nucleo/ui_visual.js";
import { _transferSess as _sessaoTransf } from "../../../sistemas/cmd_sess_store.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — geral/info/transferirsaldo.js
//   !transferirsaldo @menção valor
//   !transferirsaldo numero valor
//   !transferirsaldo numero/valor  (legado)
//   Suporte total: menção, argumento, sessão numérica
// ════════════════════════════════════════════════════════

// Extrai JID de um número digitado
function jidDeNumero(txt) {
  if (!txt) return null
  const n = String(txt).replace(/\D/g, '')
  if (n.length < 8) return null
  return `${n}@s.whatsapp.net`
}

// Extrai JID de uma menção (@55...) no texto ou no array de mencoes
function jidDeMencao(ctx, args) {
  // Tenta pegar menção do ctx
  if (ctx.mencoes && ctx.mencoes.length > 0) {
    const m = ctx.mencoes.find(j => j !== ctx.autorJid)
    if (m) return m
  }
  // Tenta extrair @numero do texto
  const raw = args.find(a => a.startsWith('@'))
  if (raw) {
    const n = raw.replace(/\D/g, '')
    if (n.length >= 8) return `${n}@s.whatsapp.net`
  }
  return null
}

// Extrai número sem @
function numDisplay(jid) {
  return jid.replace('@s.whatsapp.net', '')
}

// Executa a transferência após destJid e valor já validados
async function executarTransferencia(ctx, destJid, valor) {
  const { autorJid, prefixo } = ctx
  const p = prefixo || '!'

  if (destJid === autorJid)
    return ctx.reply(wrapReply('🩷 Você não pode transferir saldo para si mesmo.'))

  registrarUsuario(autorJid)
  registrarUsuario(destJid)

  const saldoAtual = getSaldo(autorJid)
  if (saldoAtual < valor) {
    return ctx.reply(wrapReply(card({
      titulo: "❌ SALDO INSUFICIENTE",
      emoji:  "🪙",
      linhas: [
        `💰 Seu saldo:   ${fmtRC(saldoAtual)}`,
        `💸 Necessário:  ${fmtRC(valor)}`,
        ``,
        `Recarregue com \`${p}recarga\` e tente novamente.`,
      ],
    })))
  }

  const destNum = numDisplay(destJid)
  const meuNum  = numDisplay(autorJid)

  removerSaldo(autorJid, valor, `Transferência para ${destNum}`, 'transferencia')
  adicionarSaldo(destJid, valor, `Transferência de ${meuNum}`, 'transferencia', 'credito')

  const novoSaldo = getSaldo(autorJid)

  await ctx.react('✅')
  await ctx.reply(wrapReply(card({
    titulo: "✅ TRANSFERÊNCIA REALIZADA",
    emoji:  "💸",
    linhas: [
      `💸 Valor:       ${fmtRC(valor)}`,
      `👤 Para:        wa.me/${destNum}`,
      `💰 Seu saldo:   ${fmtRC(novoSaldo)}`,
    ],
  })))

  // Notifica destinatário no PV
  try {
    await ctx.conn.sendMessage(destJid, {
      text: wrapReply(card({
        titulo: "💰 SALDO RECEBIDO",
        emoji:  "🪙",
        linhas: [
          `✅ Você recebeu *${fmtRC(valor)}*!`,
          `👤 De: wa.me/${meuNum}`,
          `💰 Seu novo saldo: ${fmtRC(getSaldo(destJid))}`,
        ],
      }))
    })
  } catch {}
}

// ── Sessão de dois passos para iOS/sem botões ─────────────
// Passo 1: pede o número do destino
// Passo 2: pede o valor
// _sessaoTransf importado de cmd_sess_store.js (singleton compartilhado)

function chaveTransf(ctx) {
  return `transf:${ctx.jid}:${ctx.autorNumber}`
}

// Intercepta respostas da sessão de transferência
// Chamado pelo handler antes de executarComando
async function interceptarTransferencia(ctx) {
  const chave = chaveTransf(ctx)
  const sess  = _sessaoTransf.get(chave)
  if (!sess) return false

  const txt = (ctx.texto || '').trim()

  // Cancelar
  if (/^cancelar$/i.test(txt)) {
    _sessaoTransf.delete(chave)
    await ctx.reply(wrapReply('✅ Transferência cancelada com sucesso.'))
    return true
  }

  if (sess.etapa === 'aguardando_destino') {
    // Aceita menção ou número digitado
    const destJid = jidDeMencao(ctx, [txt]) || jidDeNumero(txt)
    if (!destJid) {
      await ctx.reply(wrapReply('🩷 Número inválido. Digite o número com DDD ou mencione o contato.\nEx: `5511999999999` ou `@numero`\nDigite *cancelar* para sair.'))
      return true
    }
    sess.etapa   = 'aguardando_valor'
    sess.destJid = destJid
    _sessaoTransf.set(chave, sess)

    await ctx.reply(wrapReply(
      `🩷 Transferir para: wa.me/${numDisplay(destJid)}\n` +
      `💰 Seu saldo: ${fmtRC(getSaldo(ctx.autorJid))}\n\n` +
      `Agora digite o *valor* a transferir (mínimo 1 RC).\nEx: \`10\`\nDigite *cancelar* para sair.`
    ))
    return true
  }

  if (sess.etapa === 'aguardando_valor') {
    const valor = Number(txt.replace(',', '.'))
    if (!isFinite(valor) || valor < 1) {
      await ctx.reply(wrapReply('🩷 Valor inválido. Mínimo: *1 RC*. Digite *cancelar* para sair.'))
      return true
    }
    _sessaoTransf.delete(chave)
    await executarTransferencia(ctx, sess.destJid, valor)
    return true
  }

  return false
}

export default {
  nome:    'transferirsaldo',
  aliases: ['transferir', 'enviarsaldo', 'pagarusuario'],
  desc:    'Transferir saldo (RC) para outro usuário 💸',

  executar: async (ctx) => {
    const { autorJid, args, prefixo, mencoes } = ctx
    const p   = prefixo || '!'
    const raw = (args || []).join(' ').trim()

    // ── Tenta parsear argumento direto: !transferir numero valor ──
    // Suporta: "55119.../20", "55119... 20", "@55119... 20"
    let destJid = null
    let valor   = null

    // Formato legado: numero/valor
    if (raw.includes('/')) {
      const [nmrRaw, quantRaw] = raw.replace(/ \//,'/').replace('/ ','/').split('/')
      destJid = jidDeNumero(nmrRaw)
      valor   = Number((quantRaw || '').replace(',', '.'))
    }

    // Formato novo: @mencao valor OU numero valor
    if (!destJid) {
      const partes = raw.split(/\s+/)
      if (partes.length >= 2) {
        destJid = jidDeMencao(ctx, partes) || jidDeNumero(partes[0])
        valor   = Number(partes[partes.length - 1].replace(',', '.'))
      } else if (partes.length === 1 && mencoes && mencoes.length > 0) {
        // mencionou mas não deu valor → vai pedir valor
        destJid = mencoes.find(j => j !== autorJid) || null
      }
    }

    // Se tem tudo → executa direto
    if (destJid && isFinite(valor) && valor >= 1) {
      return executarTransferencia(ctx, destJid, valor)
    }

    // Se tem só destino → pede valor via sessão
    if (destJid && (!valor || !isFinite(valor) || valor < 1)) {
      const chave = chaveTransf(ctx)
      _sessaoTransf.set(chave, { etapa: 'aguardando_valor', destJid })
      setTimeout(() => _sessaoTransf.delete(chave), 3 * 60_000)

      return ctx.reply(wrapReply(
        `💸 Transferir para: wa.me/${numDisplay(destJid)}\n` +
        `💰 Seu saldo: ${fmtRC(getSaldo(autorJid))}\n\n` +
        `Digite o *valor* a transferir (mínimo 1 RC).\nEx: \`10\`\nDigite *cancelar* para sair.`
      ))
    }

    // Sem argumentos suficientes → inicia fluxo de 2 passos
    const chave = chaveTransf(ctx)
    _sessaoTransf.set(chave, { etapa: 'aguardando_destino' })
    setTimeout(() => _sessaoTransf.delete(chave), 3 * 60_000)

    const saldoAtual = getSaldo(autorJid)
    return ctx.reply(wrapReply(card({
      titulo: "💸 TRANSFERIR SALDO",
      emoji:  "🪙",
      linhas: [
        `💰 Seu saldo: ${fmtRC(saldoAtual)}`,
        ``,
        `Digite o *número* do destinatário (com DDD):`,
        `Ex: \`5511999999999\``,
        `Ou mencione: \`@contato\``,
        ``,
        `_Você tem 3 minutos. Digite *cancelar* pra sair._`,
        ``,
        `💡 Dica: use o atalho diretamente:`,
        `\`${p}transferir numero valor\``,
        `Ex: \`${p}transferir 5511999999999 20\``,
      ],
    })))
  },

  // Expõe o interceptador para o bot.js
  interceptarTransferencia,
}
