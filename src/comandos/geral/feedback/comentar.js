import { existeAvaliacao, atualizarComentario, diasDesdeComentario } from "../../../banco/feedback.js";

/**
 * ══════════════════════════════════════════════════════
 *  RAYSSA MD — comandos/geral/feedback/comentar.js
 *
 *  !comentar / !comentario
 *  Adiciona comentário textual após avaliação por nota.
 * ══════════════════════════════════════════════════════
 */

const COOLDOWN_COMENT_DIAS = 4

export default {
  nome:      'comentar',
  aliases:   ['comentar', 'comentario'],
  desc:      'Deixa um comentário sobre o bot (após avaliar)',
  categoria: 'geral',

  executar: async (ctx) => {
    const { reply, react, autorNumber, args, prefixo, nome } = ctx
    const autorJid = `${autorNumber}@s.whatsapp.net`
    const texto    = args.join(' ').trim()

    await react('💬')

    if (!existeAvaliacao(autorJid)) {
      return reply(
        `🩷 Você precisa avaliar o bot antes de comentar.\n` +
        `Use *${prefixo}avaliar <0-5>*`
      )
    }

    if (!texto) {
      return reply(
        `╭━━━〔 💬 *COMENTÁRIO* 〕━━━╮\n` +
        `┃\n` +
        `├› Manda o comentário junto:\n` +
        `┃\n` +
        `├› *${prefixo}${nome} <texto>*\n` +
        `┃\n` +
        `├› Ex: ${prefixo}${nome} bot incrível,\n` +
        `├› funciona perfeitamente!\n` +
        `┃\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      )
    }

    if (texto.length > 800) {
      return reply(`🩷 Comentário muito longo. Máximo de *800 caracteres*.`)
    }

    const dias = diasDesdeComentario(autorJid)
    if (dias < COOLDOWN_COMENT_DIAS) {
      const faltam = COOLDOWN_COMENT_DIAS - dias
      return reply(
        `🩷 Você já comentou recentemente.\n` +
        `Poderá comentar de novo em *${faltam} dia${faltam !== 1 ? 's' : ''}* 📅`
      )
    }

    atualizarComentario(autorJid, texto)
    await reply(`✅ _Comentário publicado, valeu! 🩷_`)
  },
}
