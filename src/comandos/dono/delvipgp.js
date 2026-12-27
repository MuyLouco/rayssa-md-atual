import { delVipGrupo, isVipGrupo } from "../../sistemas/vip.js";
import { box } from "../../sistemas/box.js";
import { wrapReply } from "../../nucleo/ui_visual.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — dono/delvipgp.js
//   !delvipgp  → remove VIP do grupo atual
//   Igual ao delvipgp da Rayssa Bot
// ════════════════════════════════════════════════════════

export default {
  nome:       'delvipgp',
  aliases:    ['rmvipgp', 'tiravipgp', 'removervipgp'],
  apenasDono: true,
  soGrupo:    true,

  executar: async (ctx) => {
    if (!ctx.eDono) return ctx.reply(wrapReply('👑 Este comando é exclusivo do meu dono.'))

    const grupoJid = (ctx.args[0] || '').length > 5
      ? ctx.args[0].includes('@g.us') ? ctx.args[0] : `${ctx.args[0]}@g.us`
      : ctx.jid

    if (!isVipGrupo(grupoJid)) {
      return ctx.reply(wrapReply('🩷 Este grupo não está na lista de Grupo VIP.'))
    }

    delVipGrupo(grupoJid)

    await ctx.reply(wrapReply(box('✅ GRUPO VIP REMOVIDO', [
      `📍 Grupo: ${grupoJid.replace('@g.us', '')}`,
      `🗑️ VIP do grupo removido com sucesso.`,
    ])))
  }
}
