import { adicionarSaldo, getSaldo } from "../../sistemas/saldo.js";
import { box } from "../../sistemas/box.js";
import { wrapReply } from "../../nucleo/ui_visual.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — dono/addsaldo.js
//   !addsaldo numero/valor  → adiciona saldo virtual ao usuário
//   Igual ao addsaldo da Rayssa Bot
// ════════════════════════════════════════════════════════

function extrairJid(txt) {
  if (!txt) return null
  const n = txt.replace(/\D/g, '')
  if (n.length < 8) return null
  return `${n}@s.whatsapp.net`
}

export default {
  nome:      'addsaldo',
  aliases:   ['adicionarsaldo', 'creditar'],
  apenasDono: true,

  executar: async (ctx) => {
    if (!ctx.eDono) return ctx.reply(wrapReply('👑 Este comando é exclusivo do meu dono.'))

    const q = (ctx.args || []).join(' ').trim()

    if (!q || !q.includes('/')) {
      return ctx.reply(wrapReply(box('💰 ADDSALDO — COMO USAR', [
        `Formato: !addsaldo número/valor`,
        ``,
        `Ex: !addsaldo 5511999999999/30`,
        `Ex: !addsaldo me/50`,
        ``,
        `• "me" = você mesmo`,
      ])))
    }

    const barra = q.replace(' /', '/').replace('/ ', '/').replace(' / ', '/')
    const [nmrRaw, quantRaw] = barra.split('/')

    if (!nmrRaw || !quantRaw) return ctx.reply(wrapReply('🩷 Formato inválido. Ex: `!addsaldo 5511999.../30`'))

    const valor = Number(quantRaw.replace(',', '.'))
    if (isNaN(valor) || valor <= 0) return ctx.reply(wrapReply(`🩷 Valor inválido: *${quantRaw}*`))

    const usu = nmrRaw.toLowerCase() === 'me'
      ? ctx.autorJid
      : extrairJid(nmrRaw)

    if (!usu) return ctx.reply(wrapReply('🩷 Número inválido. Ex: `!addsaldo 5511999.../30`'))

    const r = adicionarSaldo(usu, valor, 'Crédito manual pelo dono', 'addsaldo')
    if (!r.ok) return ctx.reply(wrapReply(`❌ Erro: ${r.msg}`))

    const numExib = usu.replace('@s.whatsapp.net', '')
    await ctx.reply(wrapReply(box('✅ SALDO ADICIONADO', [
      `👤 Usuário:  wa.me/${numExib}`,
      `💸 Valor:    R$ ${valor.toFixed(2)}`,
      `💰 Novo saldo: R$ ${r.saldo.toFixed(2)}`,
    ])))

    // Notifica o usuário no PV
    try {
      await ctx.conn.sendMessage(usu, {
        text: box('💰 SALDO RECEBIDO', [
          `✅ R$ ${valor.toFixed(2)} foram adicionados ao seu saldo!`,
          ``,
          `💰 Saldo atual: R$ ${r.saldo.toFixed(2)}`,
          ``,
          `Use !saldo para ver seu extrato.`,
        ])
      })
    } catch {}
  }
}
