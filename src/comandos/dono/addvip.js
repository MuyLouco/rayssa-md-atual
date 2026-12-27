import { addVip, isVip, isInfinityVip } from "../../sistemas/vip.js";
import { box } from "../../sistemas/box.js";
import { wrapReply } from "../../nucleo/ui_visual.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — dono/addvip.js
//   !addvip número/dias[/puxadas]  → número direto
//   !addvip @menção/dias[/puxadas] → marca a pessoa (resolve LID)
//   !addvip dias[/puxadas]         → responde a msg (resolve LID)
//   !addvip número/0               → VIP infinito
// ════════════════════════════════════════════════════════

function extrairJidNumerico(txt) {
  if (!txt) return null
  const n = String(txt).replace(/\D/g, '')
  if (n.length < 8) return null
  return `${n}@s.whatsapp.net`
}

export default {
  nome:      'addvip',
  aliases:   ['vipadd', 'darvip', 'setvip'],
  apenasDono: true,

  executar: async (ctx) => {
    if (!ctx.eDono) return ctx.reply(wrapReply('👑 Este comando é exclusivo do meu dono.'))

    const q = (ctx.args || []).join(' ').trim()

    // ── Usa SEMPRE os JIDs já resolvidos pelo context.js
    //    (mentionedJids/quotedParticipant já convertem @lid → número real)
    const mencoes   = ctx.mentionedJids || []
    const quotedJid = ctx.quotedParticipant || null

    let usu = null
    let diasRaw, mod

    if (mencoes.length > 0) {
      usu = mencoes[0]
      // remove menções (@número) e divide o restante por "/" ou espaços
      const limpo  = q.replace(/@[0-9]+/g, ' ').trim()
      const partes = limpo.split(/[\/\s]+/).filter(Boolean)
      diasRaw = partes[0]
      mod     = partes[1]
    } else if (quotedJid && (!q.includes('/') || isNaN(Number(q.split('/')[0].replace(/\D/g,''))))) {
      usu = quotedJid
      const partes = q.split(/[\/\s]+/).filter(Boolean)
      diasRaw = partes[0]
      mod     = partes[1]
    } else {
      if (!q || !q.includes('/')) {
        return ctx.reply(wrapReply(box('👑 ADDVIP — COMO USAR', [
          `Formato: ${ctx.prefixo}addvip número/dias`,
          ``,
          `Ex: ${ctx.prefixo}addvip 5511999999999/30`,
          `Ex: ${ctx.prefixo}addvip 5511999999999/30/puxadas`,
          `Ex: ${ctx.prefixo}addvip 5511999999999/0  → infinito`,
          ``,
          `Ou marque a pessoa:`,
          `${ctx.prefixo}addvip @fulano/30`,
          ``,
          `Ou responda a msg da pessoa:`,
          `${ctx.prefixo}addvip 30`,
        ])))
      }
      const barra = q.replace(/ \//g, '/').replace(/\/ /g, '/').replace(/ \/ /g, '/')
      const partes = barra.split('/')
      usu     = extrairJidNumerico(partes[0])
      diasRaw = partes[1]
      mod     = partes[2]
    }

    if (!usu) return ctx.reply(wrapReply('🩷 Não consegui identificar o usuário. Marque, responda ou passe o número.'))

    // Se ainda veio @lid puro (sem grupo cacheado pra resolver), tenta extrair como número.
    if (typeof usu === 'string' && usu.endsWith('@lid')) {
      // não tem como saber o número real -> avisa
      return ctx.reply(wrapReply('🩷 Não consegui resolver o LID dessa pessoa. Tente enviar o comando dentro do grupo onde ela está, ou use o número diretamente.'))
    }

    // Garante formato JID válido
    if (!String(usu).includes('@')) usu = extrairJidNumerico(usu)
    if (!usu) return ctx.reply(wrapReply('🩷 Número/JID inválido.'))

    const dias = Number(diasRaw)
    if (isNaN(dias) || dias < 0) return ctx.reply(wrapReply(`🩷 Dias inválido: *${diasRaw}*`))

    if (dias > 0 && isInfinityVip(usu)) {
      return ctx.reply(wrapReply('🩷 Impossível adicionar dias: este usuário já possui o _"VIP Infinito"_.'))
    }

    const isAdvanced = mod && ['puxadas', 'consultas', 'vip', 'advanced'].includes(String(mod).toLowerCase())
    const jaEraVip   = isVip(usu)

    addVip(usu, dias, isAdvanced)

    const numExib = String(usu).replace('@s.whatsapp.net', '').replace('@lid', '')

    await ctx.reply(wrapReply(box('👑 VIP ADICIONADO', [
      `👤 Usuário: wa.me/${numExib}`,
      `⏳ Plano:   ${dias === 0 ? 'Infinito ∞' : `${dias} dia${dias !== 1 ? 's' : ''}`}`,
      isAdvanced ? `⭐ Tipo:    VIP Advanced (com puxadas)` : `⭐ Tipo:    VIP Padrão`,
    ])))

    // Notifica no PV
    try {
      await ctx.conn.sendMessage(usu, {
        text: box('👑 VOCÊ VIROU VIP!', [
          `🎉 Parabéns! Você acaba de receber o *VIP*!`,
          ``,
          `⏳ Plano: ${dias === 0 ? 'Infinito ∞' : `${dias} dia${dias !== 1 ? 's' : ''}`}`,
          isAdvanced ? `⭐ Tipo: Advanced (com puxadas)` : `⭐ Tipo: Padrão`,
          ``,
          `Use ${ctx.prefixo}menuvip para ver seus benefícios.`,
        ])
      })
    } catch {}
  }
}
