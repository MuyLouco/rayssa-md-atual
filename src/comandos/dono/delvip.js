import { delVip, isVip } from "../../sistemas/vip.js";
import { box } from "../../sistemas/box.js";
import { wrapReply } from "../../nucleo/ui_visual.js";

function extrairJid(ctx) {
  // 1. Menções resolvidas pelo context (já trata @lid)
  const mencoes = ctx.mentionedJids || []
  if (mencoes.length > 0) return mencoes[0]
  // 2. Citação
  if (ctx.quotedParticipant) return ctx.quotedParticipant
  // 3. Argumento numérico
  const q = (ctx.args || []).join(' ').trim()
  if (!q) return null
  const n = q.replace(/\D/g, '')
  if (n.length < 8) return null
  return `${n}@s.whatsapp.net`
}

export default {
  nome:      'delvip',
  aliases:   ['rmvip', 'tiravip', 'removervip'],
  apenasDono: true,

  executar: async (ctx) => {
    if (!ctx.eDono) return ctx.reply(wrapReply('👑 Este comando é exclusivo do meu dono.'))

    const usu = extrairJid(ctx)
    if (!usu) {
      return ctx.reply(wrapReply(box('👑 DELVIP — COMO USAR', [
        `Marque o usuário ou informe o número:`,
        ``,
        `Ex: !delvip @usuario`,
        `Ex: !delvip 5511999999999`,
      ])))
    }

    if (!isVip(usu)) {
      return ctx.reply(wrapReply(`🩷 Este usuário não está na lista VIP.`))
    }

    delVip(usu)

    const numExib = String(usu).replace('@s.whatsapp.net', '').replace('@lid', '')
    await ctx.reply(wrapReply(box('✅ VIP REMOVIDO', [
      `👤 Usuário: wa.me/${numExib}`,
      `🗑️ Removido da lista VIP com sucesso.`,
    ])))
  }
}
