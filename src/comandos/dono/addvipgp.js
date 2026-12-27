import { addVipGrupo, isVipGrupo, isInfinityVipGrupo } from "../../sistemas/vip.js";
import { box } from "../../sistemas/box.js";
import { wrapReply } from "../../nucleo/ui_visual.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — dono/addvipgp.js
//   !addvipgp dias[/puxadas]  → adiciona VIP ao GRUPO atual
//   !addvipgp 0               → VIP de grupo infinito
//   Igual ao addvipgp da Rayssa Bot
// ════════════════════════════════════════════════════════

export default {
  nome:       'addvipgp',
  aliases:    ['vipgpadd', 'darvipgp', 'setvipgp'],
  apenasDono: true,
  soGrupo:    true,

  executar: async (ctx) => {
    if (!ctx.eDono) return ctx.reply(wrapReply('👑 Este comando é exclusivo do meu dono.'))
    if (!ctx.eGrupo) return ctx.reply(wrapReply('🩷 Use dentro de um grupo.'))

    const q = (ctx.args || []).join(' ').trim()

    if (!q) {
      return ctx.reply(wrapReply(box('👑 ADDVIPGP — COMO USAR', [
        `Formato: !addvipgp dias`,
        ``,
        `Ex: !addvipgp 30`,
        `Ex: !addvipgp 30/puxadas  → VIP advanced`,
        `Ex: !addvipgp 0           → VIP infinito`,
        ``,
        `• Aplica VIP ao grupo onde o comando é enviado.`,
      ])))
    }

    const barra = q.replace(' /', '/').replace('/ ', '/').replace(' / ', '/')
    const [diasRaw, mod] = barra.split('/')

    const dias = Number(diasRaw)
    if (isNaN(dias) || dias < 0) return ctx.reply(wrapReply(`🩷 Dias inválido: *${diasRaw}*`))

    if (dias > 0 && isInfinityVipGrupo(ctx.jid)) {
      return ctx.reply(wrapReply('🩷 Impossível adicionar dias — este grupo já possui _"VIP Infinito"_.'))
    }

    const isAdvanced = mod && ['puxadas', 'consultas', 'vip', 'advanced'].includes(mod.toLowerCase())
    const jaEraVip   = isVipGrupo(ctx.jid)

    addVipGrupo(ctx.jid, dias, isAdvanced, ctx.autorJid || '')

    let desc
    if (dias === 0) {
      desc = `Este grupo recebeu o *VIP Infinito* ∞ 👑`
    } else if (jaEraVip) {
      desc = `+${dias} dia${dias !== 1 ? 's' : ''} adicionado${dias !== 1 ? 's' : ''} ao VIP deste grupo ⚜️`
    } else {
      desc = `Este grupo se tornou VIP por *${dias} dia${dias !== 1 ? 's' : ''}* ✅`
    }

    await ctx.reply(wrapReply(box('👑 GRUPO VIP ADICIONADO', [
      `📍 Grupo:  ${ctx.jid.replace('@g.us', '')}`,
      `⏳ Plano:  ${dias === 0 ? 'Infinito ∞' : `${dias} dia${dias !== 1 ? 's' : ''}`}`,
      isAdvanced ? `⭐ Tipo:   VIP Advanced` : `⭐ Tipo:   VIP Padrão`,
      ``,
      desc,
    ])))
  }
}
