import { removerSaldo, getSaldo } from "../../sistemas/saldo.js";
import { box } from "../../sistemas/box.js";
import { wrapReply } from "../../nucleo/ui_visual.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — dono/rmsaldo.js
//   !rmsaldo numero/valor  → remove saldo virtual do usuário
//   Igual ao rmsaldo da Rayssa Bot
// ════════════════════════════════════════════════════════

function extrairJid(txt) {
  if (!txt) return null
  const n = txt.replace(/\D/g, '')
  if (n.length < 8) return null
  return `${n}@s.whatsapp.net`
}

export default {
  nome:      'rmsaldo',
  aliases:   ['removersaldo', 'debitar', 'descontarsaldo'],
  apenasDono: true,

  executar: async (ctx) => {
    if (!ctx.eDono) return ctx.reply(wrapReply('👑 Este comando é exclusivo do meu dono.'))

    const q = (ctx.args || []).join(' ').trim()

    if (!q || !q.includes('/')) {
      return ctx.reply(wrapReply(box('💰 RMSALDO — COMO USAR', [
        `Formato: !rmsaldo número/valor`,
        ``,
        `Ex: !rmsaldo 5511999999999/30`,
        `Ex: !rmsaldo me/10`,
        ``,
        `• Permite saldo negativo (ajuste forçado do dono)`,
      ])))
    }

    const barra = q.replace(' /', '/').replace('/ ', '/').replace(' / ', '/')
    const [nmrRaw, quantRaw] = barra.split('/')

    if (!nmrRaw || !quantRaw) return ctx.reply(wrapReply('🩷 Formato inválido. Ex: `!rmsaldo 5511999.../30`'))

    const valor = Number(quantRaw.replace(',', '.'))
    if (isNaN(valor) || valor <= 0) return ctx.reply(wrapReply(`🩷 Valor inválido: *${quantRaw}*`))

    const usu = nmrRaw.toLowerCase() === 'me'
      ? ctx.autorJid
      : extrairJid(nmrRaw)

    if (!usu) return ctx.reply(wrapReply('🩷 Número inválido. Ex: `!rmsaldo 5511999.../30`'))

    const saldoAntes = getSaldo(usu)
    const r = removerSaldo(usu, valor, 'Débito manual pelo dono', 'rmsaldo', { permitirNegativo: true })
    if (!r.ok) return ctx.reply(wrapReply(`❌ Erro: ${r.msg}`))

    const numExib = usu.replace('@s.whatsapp.net', '')
    await ctx.reply(wrapReply(box('✅ SALDO REMOVIDO', [
      `👤 Usuário:    wa.me/${numExib}`,
      `💸 Removido:   R$ ${valor.toFixed(2)}`,
      `📊 Antes:      R$ ${saldoAntes.toFixed(2)}`,
      `💰 Agora:      R$ ${r.saldo.toFixed(2)}`,
    ])))
  }
}
