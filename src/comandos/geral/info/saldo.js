import { isVip } from "../../../sistemas/vip.js";
import { getAluguel } from "../../../sistemas/aluguel.js";
import * as lealdade from "../../../sistemas/lealdade.js";
import { wrapReply } from "../../../nucleo/ui_visual.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — geral/info/saldo.js   (RAYCOIN)
//   !saldo            → ver saldo + nível de lealdade
//   !saldo historico  → últimas transações
//   !saldo top        → ranking
//   !saldo lealdade   → detalhe do programa de fidelidade
// ════════════════════════════════════════════════════════

import {
  getSaldo, getInfoSaldo, getCortesiaCreditos,
  historicoUsuario, topSaldo, somaSaldoTotal, totalUsuariosSaldo,
  registrarUsuario, fmtRC, MOEDA, MOEDA_ABREV, MOEDA_EMOJI,
} from '../../../sistemas/saldo.js';
import { box } from '../../../sistemas/box.js';
function iconeTipo(tipo) {
  return ({
    recarga:  '💳',
    credito:  '💰',
    debito:   '💸',
    compra:   '🛒',
    ajuste:   '⚙️',
    cashback: '💎',
    bonus:    '🎁',
  })[tipo] || '🔄'
}

function fmtData(ts) {
  return new Date(ts * 1000).toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit', month: '2-digit', year: '2-digit',
    hour: '2-digit', minute: '2-digit',
  })
}

export default {
  nome:    'saldo',
  aliases: ['meusaldo', 'moedas', 'coins', 'carteira', 'wallet', 'raycoin'],
  desc:    `Ver seus ${MOEDA} e histórico ${MOEDA_EMOJI}`,

  executar: async (ctx) => {
    const { autorJid, autorNome, args, prefixo } = ctx
    const sub = (args[0] || '').toLowerCase()
    registrarUsuario(autorJid)

    // ── !saldo lealdade ──────────────────────────────────
    if (['lealdade', 'fidelidade', 'tier', 'nivel'].includes(sub)) {
      return ctx.reply(wrapReply(box('🏅 LEALDADE RAYSSA', [
        lealdade.resumoTexto(autorJid),
        ``,
        `💡 Compre planos / VIP / serviços com ${MOEDA_ABREV} para subir de nível.`,
        `_${prefixo}recarga_ para adicionar ${MOEDA_ABREV}.`,
      ])))
    }

    // ── !saldo historico ─────────────────────────────────
    if (['historico', 'hist', 'extrato', 'h'].includes(sub)) {
      const txs = historicoUsuario(autorJid, 15)
      if (!txs.length) {
        return ctx.reply(wrapReply(box('📜 EXTRATO', [
          `Nenhuma transação registrada ainda.`,
          ``,
          `Faça uma recarga com *${prefixo}recarga*`,
        ])))
      }

      const linhas = [`╭━━━ 📜 𝐄𝐗𝐓𝐑𝐀𝐓𝐎 — últimas ${txs.length}`]
      for (const tx of txs) {
        const sinal = tx.valor >= 0 ? '+' : ''
        linhas.push(
          `├› ${iconeTipo(tx.tipo)} ${sinal}${Math.abs(tx.valor).toFixed(2)} ${MOEDA_ABREV} — ${tx.descricao || tx.tipo}`,
          `│   _${fmtData(tx.timestamp)} • saldo: ${Number(tx.saldo_apos).toFixed(2)} ${MOEDA_ABREV}_`,
        )
      }
      linhas.push(`╰› ${MOEDA_EMOJI} ${MOEDA}`)
      return ctx.reply(wrapReply(linhas.join('\n')))
    }

    // ── !saldo top ───────────────────────────────────────
    if (['top', 'rank', 'ranking', 'rico'].includes(sub)) {
      const lista  = topSaldo(10)
      const total  = somaSaldoTotal()
      const nTotal = totalUsuariosSaldo()

      if (!lista.length) return ctx.reply(wrapReply(`🩷 Nenhum usuário com ${MOEDA_ABREV} ainda.`))

      const linhas = [
        `╭━━━ 🏆 𝐑𝐀𝐍𝐊𝐈𝐍𝐆 ${MOEDA_ABREV}`,
        `├› ${MOEDA_EMOJI} Total em circulação: ${total.toFixed(2)} ${MOEDA_ABREV}`,
        `├› 👥 Usuários: ${nTotal}`,
        `╰━━━`,
        ``,
      ]
      const medalhas = ['🥇', '🥈', '🥉']
      lista.forEach((r, i) => {
        const numExib = r.user_jid.replace('@s.whatsapp.net', '')
        linhas.push(`${medalhas[i] || `${i + 1}º`} wa.me/${numExib}  —  ${Number(r.saldo).toFixed(2)} ${MOEDA_ABREV}`)
      })
      linhas.push(``, `_© Muylouco Labs · Rayssa MD 🩷_`)
      return ctx.reply(wrapReply(linhas.join('\n')))
    }

    // ── !saldo (padrão) ──────────────────────────────────
    const saldoAtual = getSaldo(autorJid)
    const cort       = getCortesiaCreditos(autorJid)
    const vip        = isVip(autorJid)
    const numExib    = autorJid.replace('@s.whatsapp.net', '').replace('@lid', '')
    const aluguelAtivo = ctx.eGrupo ? getAluguel(ctx.jid) : null
    const tier       = lealdade.infoLealdade(autorJid).tier

    const linhas = [
      `╭━━━ ${MOEDA_EMOJI} 𝐌𝐄𝐔 ${MOEDA.toUpperCase()}`,
      `├› 👤 ${autorNome}`,
      `├› 📱 wa.me/${numExib}`,
      `├› ${MOEDA_EMOJI} Saldo: *${saldoAtual.toFixed(2)} ${MOEDA_ABREV}*`,
      `├› 🏅 Nível: ${tier.nome}`,
      `├› 🎁 Cortesias: *${cort}*`,
      `├› 👑 VIP: ${vip ? '✅' : '❌'}`,
      aluguelAtivo && aluguelAtivo.horas > 0 ? `├› 🤖 Aluguel grupo: ✅` : null,
      `├›`,
      `├› _${prefixo}saldo historico_ → extrato`,
      `├› _${prefixo}saldo top_       → ranking`,
      `├› _${prefixo}saldo lealdade_  → programa de fidelidade`,
      `├› _${prefixo}recarga_         → comprar ${MOEDA_ABREV}`,
      `├› _${prefixo}alugar_          → alugar grupo (${MOEDA_ABREV})`,
      `├› _${prefixo}comprarvip_      → virar VIP (${MOEDA_ABREV})`,
      `╰› ${MOEDA_EMOJI} ${MOEDA}`,
    ].filter(Boolean).join('\n')

    return ctx.reply(wrapReply(linhas))
  },
}
