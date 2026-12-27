import { addVipGrupo, isVipGrupo, isInfinityVipGrupo } from "../../sistemas/vip.js";
import { box } from "../../sistemas/box.js";
import { wrapReply } from "../../nucleo/ui_visual.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — dono/addgpvip.js
//   !addgpvip <id_grupo> <dias>  → adiciona VIP a qualquer grupo pelo JID/número
//   !addgpvip <id_grupo> 0       → VIP infinito
// ════════════════════════════════════════════════════════

export default {
  nome:       'addgpvip',
  aliases:    ['addvipgrupo', 'gpvip'],
  apenasDono: true,

  executar: async (ctx) => {
    if (!ctx.eDono) return ctx.reply(wrapReply('👑 Este comando é exclusivo do meu dono.'))

    const [idRaw, diasRaw] = (ctx.args || [])

    if (!idRaw || diasRaw === undefined) {
      return ctx.reply(wrapReply(box('👑 ADDGPVIP — COMO USAR', [
        `Formato: !addgpvip <id_grupo> <dias>`,
        ``,
        `Ex: !addgpvip 5511999999999 30`,
        `Ex: !addgpvip 5511999999999 0  → VIP infinito`,
        ``,
        `• O ID do grupo é o número que aparece no JID`,
        `• (ex: 120363xxxxxx@g.us → use 120363xxxxxx)`,
      ])))
    }

    const grupoJid = idRaw.includes('@g.us') ? idRaw : `${idRaw.replace(/\D/g, '')}@g.us`
    const dias     = Number(diasRaw)

    if (isNaN(dias) || dias < 0)
      return ctx.reply(wrapReply(`🩷 Dias inválido: *${diasRaw}*`))

    if (dias > 0 && isInfinityVipGrupo(grupoJid))
      return ctx.reply(wrapReply('🩷 Impossível — este grupo já possui _"VIP Infinito"_.'))

    const jaEraVip = isVipGrupo(grupoJid)
    addVipGrupo(grupoJid, dias)

    let desc
    if (dias === 0)       desc = `Grupo recebeu o *VIP Infinito* ∞ 👑`
    else if (jaEraVip)    desc = `+${dias} dia${dias !== 1 ? 's' : ''} adicionados ao VIP ⚜️`
    else                  desc = `Grupo tornou-se VIP por *${dias} dia${dias !== 1 ? 's' : ''}* ✅`

    await ctx.reply(wrapReply(box('👑 GRUPO VIP ADICIONADO', [
      `📍 Grupo: ${grupoJid.replace('@g.us', '')}`,
      `⏳ Plano: ${dias === 0 ? 'Infinito ∞' : `${dias} dia${dias !== 1 ? 's' : ''}`}`,
      ``,
      desc,
    ])))
  }
}
