import { recarregarSaldo, getSaldo, registrarUsuario, fmtRC, MOEDA, MOEDA_ABREV } from "../../../sistemas/saldo.js";
import { botoesAtivos, enviarBotoes, enviarBottomSheet, btn } from "../../../ajudantes/botoes.js";
import { criarSessao, modoTexto, enviarMenuNumerico } from "../../../ajudantes/sessao_escolha.js";
import { box } from "../../../sistemas/box.js";
import { wrapReply } from "../../../nucleo/ui_visual.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — geral/loja/recarga.js
//   !recarga [valor em R$]  → recarrega RAYCOIN via PIX
//
//   👉 ESTA É A ÚNICA COISA DO BOT QUE COBRA DINHEIRO REAL.
//      Todo o resto (aluguel, VIP, etc.) é pago com RC.
//   👉 1 RC = R$ 1,00. Você paga R$N e recebe N RC.
// ════════════════════════════════════════════════════════

const VALORES = [1, 2, 3, 5, 10, 15, 20, 25, 30, 40, 50, 60, 70, 80, 90, 100]

const GRUPOS_MENU = VALORES.map(v => ({
  label: `R$ ${v.toFixed(2)} = ${v} ${MOEDA_ABREV}`,
  valor: v,
}))

async function iniciarCobranca(ctx, nmr) {
  await ctx.react('💳')
  const isIOS = modoTexto(ctx)

  // A cobrança fica no próprio grupo onde a recarga foi solicitada.
  // O usuário continua sendo o titular que receberá os RC após a confirmação
  // real do Mercado Pago.
  const usuarioJid = ctx.autorJid
  const destinoJid = ctx.jid

  let r
  try {
    r = await recarregarSaldo(ctx.conn, usuarioJid, nmr, {
      isIOS,
      destinoJid,
      quoted: ctx.msg,
    })
  } catch (e) {
    await ctx.react('❌')
    return ctx.reply(wrapReply(box('⚙️ ERRO NA RECARGA', [
      `Não consegui gerar o PIX agora.`,
      ``,
      `Tente novamente em alguns minutos ou`,
      `💬 fale com o dono se persistir.`,
      ``,
      `_(${(e && e.message) || 'falha'})_`,
    ])))
  }

  if (r?.ok && !r?.payment_id && typeof r?.saldo === 'number') {
    await ctx.react('✅')
    return ctx.reply(wrapReply(box(`✅ RECARGA REALIZADA`, [
      `💳 Pago:        R$ ${nmr.toFixed(2)}`,
      `🪙 Creditado:   ${nmr.toFixed(2)} ${MOEDA_ABREV}`,
      `💰 Novo saldo:  ${fmtRC(r.saldo)}`,
      ``,
      `_(Modo direto — sem PIX configurado)_`,
    ])))
  }

  if (r?.ok && r?.payment_id) {
    await ctx.react('🪙')
    return
  }

  await ctx.react('❌')
  return ctx.reply(wrapReply(box('⚙️ RECARGA INDISPONÍVEL', [
    r?.msg || 'Não foi possível gerar o PIX agora.',
    ``,
    `💬 Tente novamente ou fale com o dono.`,
  ])))
}

export default {
  nome:    'recarga',
  aliases: ['recarregar', 'addcoins', 'comprarrc', 'comprarraycoin'],
  desc:    `Recarregar ${MOEDA} via PIX 🪙`,

  executar: async (ctx) => {
    const { autorJid, autorNome, args, prefixo } = ctx
    const q   = (args[0] || '').trim().replace(',', '.')
    const nmr = Number(q)

    registrarUsuario(autorJid)
    const saldoAtual = getSaldo(autorJid)

    if (q && isFinite(nmr) && nmr >= 1) {
      return iniciarCobranca(ctx, Math.round(nmr * 100) / 100)
    }

    const isIOS = modoTexto(ctx)

    if (isIOS) {
      criarSessao(ctx, {
        id:      'recarga',
        opcoes:  GRUPOS_MENU,
        tempoMs: 2 * 60_000,
        callback: async (ctx2, opcao) => iniciarCobranca(ctx2, opcao.valor),
      })

      await enviarMenuNumerico(ctx, {
        titulo: `RECARGA DE ${MOEDA.toUpperCase()}`,
        emoji:  '🪙',
        header: `💰 Saldo atual: ${fmtRC(saldoAtual)}\n💡 1 RC = R$ 1,00 — é a única coisa que custa dinheiro!`,
        opcoes: GRUPOS_MENU.map(g => ({ label: `💳 ${g.label}`, desc: `Recarregar ${g.label}` })),
        tempo:  120,
      })
      return
    }

    const rows = VALORES.map(v => ({
      title:       `💳 R$ ${v.toFixed(2)} → ${v} ${MOEDA_ABREV}`,
      description: `Recarregar ${v} ${MOEDA_ABREV}`,
      id:          `${prefixo}recarga ${v}`,
    }))

    const linhasFallback = [
      `╭━━━ 🪙 𝐑𝐄𝐂𝐀𝐑𝐆𝐀 𝐃𝐄 ${MOEDA.toUpperCase()}`,
      `├› 💰 Saldo atual: ${fmtRC(saldoAtual)}`,
      `├› 💡 1 RC = R$ 1,00`,
      `╰━━━`,
      ``,
      `Escolha um valor abaixo:`,
      ``,
      ...VALORES.map(v => `• R$ ${v.toFixed(2)} → ${v} ${MOEDA_ABREV}   \`${prefixo}recarga ${v}\``),
      ``,
      `_© Muylouco Labs · Rayssa MD 🩷_`,
    ]

    const ok = await enviarBottomSheet(ctx, {
      body:      `${autorNome}, escolha o valor da recarga abaixo 👇\n_(1 ${MOEDA_ABREV} = R$ 1,00)_`,
      footer:    `🪙 ${MOEDA}`,
      listTitle: '💳 Escolha o valor',
      sections:  [{ title: 'Valores disponíveis', rows }],
    }).catch(() => false)

    if (!ok) await ctx.reply(wrapReply(linhasFallback.join('\n')))
  },
}
