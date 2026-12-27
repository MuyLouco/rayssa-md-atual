import { PLANOS_VIP, PLANOS_VIPGP, comprarVip, comprarVipGrupo, isVip, isVipGrupo, formatarTempoVip, getVip, getVipGrupo } from "../../sistemas/vip.js";
import { getSaldo, fmtRC, MOEDA_ABREV } from "../../sistemas/saldo.js";
import { painel, card } from "../../ajudantes/visual.js";
import { wrapReply } from "../../nucleo/ui_visual.js";
import { criarSessao, modoTexto, enviarMenuNumerico } from "../../ajudantes/sessao_escolha.js";
import { botoesAtivos, enviarBotoes, enviarBottomSheet, btn } from "../../ajudantes/botoes.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — vip/comprarvip.js
//   Compra VIP (usuário ou grupo) pagando com saldo (RC).
//   !comprarvip [planoId]        → VIP de usuário
//   !comprarvipgp [planoId]      → VIP de grupo (só dentro do grupo)
// ════════════════════════════════════════════════════════

function corpoOK(plano, r, tipo) {
  const linhas = [
    `${tipo === 'grupo' ? '👑' : '💎'} *${tipo === 'grupo' ? 'VIP do grupo' : 'VIP de usuário'} ativado!*`,
    `📦 Plano: *${plano.label}*`,
    `💸 Pago:  ${fmtRC(plano.precoRC)}`,
    `💰 Saldo: ${fmtRC(r.saldo)}`,
  ]
  if (r.cashback > 0)                          linhas.push(`💎 Cashback: +${fmtRC(r.cashback)} (${r.tier?.nome || ''})`)
  if (r.novosCortesia > 0)                     linhas.push(`🎁 +${r.novosCortesia} cortesia(s) bônus!`)
  return linhas.join("\n")
}

function fluxoCompra({ tipo, planos, comando, executarCompra, estaAtivo, getReg }) {
  return async (ctx) => {
    const { autorJid, jid, prefixo, args, eGrupo } = ctx
    const saldoUser = getSaldo(autorJid)
    const isIOS     = modoTexto(ctx)

    if (tipo === 'grupo' && !eGrupo) return ctx.reply(wrapReply(`❌ Use \`${prefixo}${comando}\` dentro de um grupo.`))

    // Já é VIP?
    const alvo = tipo === 'grupo' ? jid : autorJid
    if (estaAtivo(alvo)) {
      return ctx.reply(wrapReply(card({
        titulo: `${tipo === 'grupo' ? 'GRUPO' : 'VOCÊ'} JÁ É VIP`,
        emoji:  tipo === 'grupo' ? '👑' : '💎',
        linhas: [
          `Tempo: *${formatarTempoVip(getReg(alvo))}*`,
          `Renove escolhendo um plano abaixo.`,
        ],
      })))
    }

    // Atalho: !comprarvip <id>
    if (args[0]) {
      const id = Number(args[0])
      const plano = planos.find(p => p.id === id)
      if (!plano) return ctx.reply(wrapReply(`❌ Plano inválido. Use \`${prefixo}${comando}\` para listar.`))
      return executarEcompra(ctx, plano)
    }

    const opcoes = planos.map(p => ({
      label: `${tipo === 'grupo' ? '👑' : '💎'} ${p.label}`,
      desc:  `${p.precoRC} ${MOEDA_ABREV}`,
      valor: String(p.id),
    }))

    const corpo = painel({
      titulo: tipo === 'grupo' ? "COMPRAR VIP DE GRUPO" : "COMPRAR VIP",
      emoji:  tipo === 'grupo' ? "👑" : "💎",
      header: [
        `🪙 Seu saldo: ${fmtRC(saldoUser)}`,
        `💡 Pague com ${MOEDA_ABREV} — recarregue com \`${prefixo}recarga\``,
      ],
      secoes: [{
        emoji: "📦", titulo: "PLANOS",
        itens: opcoes.map((p, i) => `*${i + 1}.* ${p.label} — ${p.desc}`),
      }],
    })

    async function executarEcompra(ctx2, plano) {
      const r = executarCompra(plano, ctx2)
      if (!r.ok) {
        if (r.faltam != null) {
          return ctx2.reply(wrapReply(card({
            titulo: "💸 SALDO INSUFICIENTE",
            emoji:  "🪙",
            linhas: [
              `Plano: *${plano.label}* — custa ${fmtRC(plano.precoRC)}`,
              `Seu saldo: ${fmtRC(getSaldo(ctx2.autorJid))}`,
              `Faltam: *${fmtRC(r.faltam)}*`,
              ``,
              `💳 Recarregue: \`${prefixo}recarga ${Math.ceil(r.faltam)}\``,
            ],
          })))
        }
        return ctx2.reply(wrapReply(`❌ ${r.msg}`))
      }
      await ctx2.react('✅')
      return ctx2.reply(wrapReply(card({
        titulo: "✅ VIP ATIVADO",
        emoji:  tipo === 'grupo' ? '👑' : '💎',
        linhas: corpoOK(plano, r, tipo).split("\n"),
      })))
    }

    if (isIOS) {
      criarSessao(ctx, {
        id: comando, opcoes, tempoMs: 3 * 60_000,
        callback: async (ctx2, opcao) => {
          const plano = planos.find(p => String(p.id) === opcao.valor)
          if (plano) return executarEcompra(ctx2, plano)
        },
      })
      await enviarMenuNumerico(ctx, {
        titulo: tipo === 'grupo' ? 'COMPRAR VIP DE GRUPO' : 'COMPRAR VIP',
        emoji:  tipo === 'grupo' ? '👑' : '💎',
        header: `🪙 Saldo: ${fmtRC(saldoUser)}`,
        opcoes,
        tempo: 180,
      })
      return
    }

    const rows = opcoes.map(p => ({
      title:       p.label,
      description: p.desc,
      id:          `${prefixo}${comando} ${p.valor}`,
    }))

    const ok = await enviarBottomSheet(ctx, {
      body:      corpo,
      footer:    '🪙 Rayssa MD',
      listTitle: tipo === 'grupo' ? '👑 Escolher VIP' : '💎 Escolher VIP',
      sections:  [{ title: 'Planos', rows }],
    }).catch(() => false)

    if (!ok) await ctx.reply(wrapReply(corpo))
  }
}

export default [
  {
    nome: "comprarvip",
    aliases: ["assinarvip", "virarvip"],
    desc: `Comprar VIP de usuário pagando com ${MOEDA_ABREV}`,
    executar: fluxoCompra({
      tipo: 'usuario',
      planos: PLANOS_VIP,
      comando: 'comprarvip',
      executarCompra: (plano, ctx) => comprarVip(ctx.autorJid, plano.id),
      estaAtivo: isVip,
      getReg:    getVip,
    }),
  },
  {
    nome: "comprarvipgp",
    aliases: ["assinarvipgp", "viparlivre", "comprarvipgrupo"],
    soGrupo: true,
    desc: `Comprar VIP do grupo pagando com ${MOEDA_ABREV}`,
    executar: fluxoCompra({
      tipo: 'grupo',
      planos: PLANOS_VIPGP,
      comando: 'comprarvipgp',
      executarCompra: (plano, ctx) => comprarVipGrupo(ctx.autorJid, ctx.jid, plano.id),
      estaAtivo: isVipGrupo,
      getReg:    getVipGrupo,
    }),
  },
]
