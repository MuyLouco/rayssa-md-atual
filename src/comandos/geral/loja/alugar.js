import { botoesAtivos, enviarBotoes, enviarBottomSheet, btn } from "../../../ajudantes/botoes.js";
import { criarSessao, modoTexto, enviarMenuNumerico } from "../../../ajudantes/sessao_escolha.js";
import { getPlanosAluguel, getAluguel, formatarTempo, comprarAluguel, usarCreditoCortesia, podeUsarPrimeiraVez, marcarPrimeiraVez, addCortesia, grupoPodeCortesia, marcarCortesiaGrupo, isGrupoComPlanoAtivo } from "../../../sistemas/aluguel.js";
import { getSaldo, fmtRC, getCortesiaCreditos, MOEDA_ABREV } from "../../../sistemas/saldo.js";
import { getConfig } from "../../../banco/db.js";
import { painel, card } from "../../../ajudantes/visual.js";
import { wrapReply } from "../../../nucleo/ui_visual.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — geral/loja/alugar.js  (REFATORADO)
//   Compra do plano debita do SALDO (Raycoin). Sem PIX.
// ════════════════════════════════════════════════════════

const SUPORTE_NUM = String(process.env.SUPORTE_NUM || "559991412263").replace(/\D/g, "")

function corpoSucesso(plano, r) {
  const linhas = [
    `🛡️ *Aluguel ativado neste grupo!*`,
    `📦 Plano: *${plano.label}*`,
    `💸 Pago:  ${fmtRC(plano.precoRC)}`,
    `💰 Saldo: ${fmtRC(r.saldo)}`,
  ]
  if (r.cashback && r.cashback > 0)            linhas.push(`💎 Cashback: +${fmtRC(r.cashback)} (${r.tier?.nome || ''})`)
  if (r.novosCortesia && r.novosCortesia > 0)  linhas.push(`🎁 Você ganhou ${r.novosCortesia} cortesia(s) bônus!`)
  return linhas.join("\n")
}

async function processarEscolha(ctx, escolha) {
  const { jid, autorJid, autorRealJid, autorNome, prefixo } = ctx
  const dono = getConfig("dono_principal", "")

  // ── Teste grátis primeira vez (3d) ─────────────────────
  if (escolha === 'primeiravez') {
    if (!podeUsarPrimeiraVez(autorJid))
      return ctx.reply(wrapReply(`⚠️ Você já usou o teste grátis de primeira vez.\nUse \`${prefixo}recarga\` ou \`${prefixo}alugar\` para contratar um plano.`))
    if (isGrupoComPlanoAtivo(jid))
      return ctx.reply(wrapReply(`⚠️ Este grupo já tem um aluguel ativo.`))
    addCortesia(jid, 72)
    marcarPrimeiraVez(autorJid)
    marcarCortesiaGrupo(jid, autorJid)
    return ctx.reply(wrapReply(card({
      titulo: "🎁 TESTE GRÁTIS ATIVADO",
      emoji:  "🎉",
      linhas: [
        `Você acabou de ativar *3 dias grátis*!`,
        `Aproveite — depois use \`${prefixo}recarga\` para comprar ${MOEDA_ABREV}.`,
      ],
    })))
  }

  // ── Cortesia da lealdade (1 crédito = 24h) ─────────────
  if (escolha === 'cortesia_credito') {
    const r = usarCreditoCortesia(autorJid, jid, 24)
    if (!r.ok) return ctx.reply(wrapReply(`❌ ${r.msg}`))
    return ctx.reply(wrapReply(card({
      titulo: "🎁 CORTESIA APLICADA",
      emoji:  "✨",
      linhas: [
        `Você usou 1 crédito de cortesia.`,
        `⏳ Grupo ativo por *24h*.`,
        `🎁 Cortesias restantes: *${getCortesiaCreditos(autorJid)}*`,
      ],
    })))
  }

  // ── Compra normal com saldo ────────────────────────────
  const planoId = Number(escolha)
  const plano   = getPlanosAluguel().find(p => p.id === planoId)
  if (!plano) return ctx.reply(wrapReply(`❌ Plano inválido.`))

  const clienteReal = (autorRealJid && !autorRealJid.endsWith("@lid")) ? autorRealJid : autorJid
  const r = comprarAluguel(clienteReal, jid, plano.id)
  if (!r.ok) {
    if (r.faltam != null) {
      return ctx.reply(wrapReply(card({
        titulo: "💸 SALDO INSUFICIENTE",
        emoji:  "🪙",
        linhas: [
          `Plano: *${plano.label}* — custa ${fmtRC(plano.precoRC)}`,
          `Seu saldo: ${fmtRC(getSaldo(autorJid))}`,
          `Faltam: *${fmtRC(r.faltam)}*`,
          ``,
          `💳 Recarregue agora: \`${prefixo}recarga ${Math.ceil(r.faltam)}\``,
        ],
      })))
    }
    return ctx.reply(wrapReply(`❌ ${r.msg}`))
  }

  await ctx.react('✅')
  return ctx.reply(wrapReply(card({
    titulo: "✅ ALUGUEL ATIVADO",
    emoji:  "🩷",
    linhas: corpoSucesso(plano, r).split("\n"),
  })))
}

export default {
  nome: "alugar",
  aliases: ["contratar", "renovar", "planos"],
  soGrupo: true,
  executar: async (ctx) => {
    const { jid, autorJid, prefixo } = ctx
    const dono    = getConfig("dono_principal", "")
    const aluguel = getAluguel(jid)
    const isIOS   = modoTexto(ctx)
    const saldoUser = getSaldo(autorJid)
    const cortUser  = getCortesiaCreditos(autorJid)

    // ── Grupo já alugado ─────────────────────────────────
    if (aluguel && aluguel.horas > 0) {
      const tempo = formatarTempo(aluguel.horas)
      const corpo = card({
        titulo: "GRUPO JÁ ALUGADO",
        emoji:  "🩷",
        linhas: [
          `📍 este grupo já está ativo`,
          `⏳ tempo restante: *${tempo}*`,
          ``,
          `🪙 seu saldo: ${fmtRC(saldoUser)}`,
          `🎁 cortesias: *${cortUser}*`,
        ],
      })
      return ctx.reply(wrapReply(corpo))
    }

    // ── Montar opções ────────────────────────────────────
    const opcoesPlanos = getPlanosAluguel().map(p => ({
      label: `⚡ ${p.label}`,
      desc:  `${p.precoRC} ${MOEDA_ABREV}`,
      valor: String(p.id),
    }))

    const opcoesExtras = []
    if (podeUsarPrimeiraVez(autorJid))
      opcoesExtras.push({ label: `🎁 Teste grátis (3 dias)`, desc: `Primeira vez, sem custo`, valor: 'primeiravez' })
    if (cortUser > 0)
      opcoesExtras.push({ label: `✨ Usar cortesia (24h)`, desc: `Você tem ${cortUser} crédito(s)`, valor: 'cortesia_credito' })

    const opcoesMenu = [...opcoesPlanos, ...opcoesExtras]

    const corpo = painel({
      titulo: "CONTRATAR RAYSSA MD",
      emoji:  "🪙",
      header: [
        `🪙 Seu saldo: ${fmtRC(saldoUser)}`,
        `🎁 Cortesias: ${cortUser}`,
        `💡 Pague com ${MOEDA_ABREV} — recarregue em \`${prefixo}recarga\``,
      ],
      secoes: [
        {
          emoji: "📦", titulo: "PLANOS DISPONÍVEIS",
          itens: opcoesMenu.map((p, i) => `*${i + 1}.* ${p.label} — ${p.desc}`),
        },
      ],
    })

    // ── iOS / texto → menu numérico ──────────────────────
    if (isIOS) {
      criarSessao(ctx, {
        id:      'alugar',
        opcoes:  opcoesMenu,
        tempoMs: 3 * 60_000,
        callback: async (ctx2, opcao) => processarEscolha(ctx2, opcao.valor),
      })
      await enviarMenuNumerico(ctx, {
        titulo: 'CONTRATAR RAYSSA MD',
        emoji:  '🪙',
        header: `🪙 Saldo: ${fmtRC(saldoUser)}  •  🎁 Cortesias: ${cortUser}`,
        opcoes: opcoesMenu.map(p => ({ label: p.label, desc: p.desc })),
        tempo:  180,
      })
      return
    }

    // ── Botões (Android) ──────────────────────────────────
    const rows = opcoesMenu.map((p, i) => ({
      title:       `🩷 ${p.label}`,
      description: p.desc,
      id:          `${prefixo}alugar ${p.valor}`,
    }))

    // Atalho: !alugar <id> compra direto
    if (ctx.args && ctx.args[0]) {
      return processarEscolha(ctx, String(ctx.args[0]).toLowerCase())
    }

    const ok = await enviarBottomSheet(ctx, {
      body:      corpo,
      footer:    '🪙 Rayssa MD',
      listTitle: '📦 Escolher plano',
      sections:  [{ title: '𝐏𝐥𝐚𝐧𝐨𝐬 𝐝𝐢𝐬𝐩𝐨𝐧í𝐯𝐞𝐢𝐬', rows }],
      extraButtons: [
        { name: 'cta_url', buttonParamsJson: JSON.stringify({ display_text: '💬 Falar com o dono', url: `https://wa.me/${SUPORTE_NUM}` }) },
      ],
    }).catch(() => false)

    if (!ok) {
      criarSessao(ctx, {
        id:      'alugar',
        opcoes:  opcoesMenu,
        tempoMs: 3 * 60_000,
        callback: async (ctx2, opcao) => processarEscolha(ctx2, opcao.valor),
      })
      await enviarMenuNumerico(ctx, {
        titulo: 'CONTRATAR RAYSSA MD',
        emoji:  '🪙',
        header: `🪙 Saldo: ${fmtRC(saldoUser)}`,
        opcoes: opcoesMenu.map(p => ({ label: p.label, desc: p.desc })),
        tempo:  180,
      })
    }
  },
}
