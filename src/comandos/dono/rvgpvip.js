import { delVipGrupo, isVipGrupo } from "../../sistemas/vip.js";
import { box } from "../../sistemas/box.js";
import { wrapReply } from "../../nucleo/ui_visual.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — dono/rvgpvip.js
//   !rvgpvip <id_grupo>  → remove VIP de qualquer grupo pelo JID/número
// ════════════════════════════════════════════════════════

export default {
  nome:       'rvgpvip',
  aliases:    ['rmgpvip', 'delgpvip', 'removergpvip'],
  apenasDono: true,

  executar: async (ctx) => {
    if (!ctx.eDono) return ctx.reply(wrapReply('👑 Este comando é exclusivo do meu dono.'))

    const [idRaw] = (ctx.args || [])

    if (!idRaw) {
      return ctx.reply(wrapReply(box('🗑️ RVGPVIP — COMO USAR', [
        `Formato: !rvgpvip <id_grupo>`,
        ``,
        `Ex: !rvgpvip 120363xxxxxx`,
        ``,
        `• Remove o VIP do grupo informado.`,
      ])))
    }

    const grupoJid = idRaw.includes('@g.us') ? idRaw : `${idRaw.replace(/\D/g, '')}@g.us`

    if (!isVipGrupo(grupoJid))
      return ctx.reply(wrapReply('🩷 Este grupo não está na lista de Grupo VIP.'))

    delVipGrupo(grupoJid)

    await ctx.reply(wrapReply(box('✅ GRUPO VIP REMOVIDO', [
      `📍 Grupo: ${grupoJid.replace('@g.us', '')}`,
      `🗑️ VIP removido com sucesso.`,
    ])))
  }
}
