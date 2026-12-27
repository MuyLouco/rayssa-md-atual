import { getDonoPrincipal } from "../../../banco/db.js";
import { salvarSugestao } from "../../../banco/feedback.js";

/**
 * ══════════════════════════════════════════════════════
 *  RAYSSA MD — comandos/geral/feedback/sugestao.js
 *
 *  !sugestao / !sugestão
 *  Envia sugestão de melhoria para o dono do bot.
 * ══════════════════════════════════════════════════════
 */

export default {
  nome:      'sugestao',
  aliases:   ['sugestao', 'sugestão'],
  desc:      'Manda uma sugestão pro dono do bot 💡',
  categoria: 'geral',

  executar: async (ctx) => {
    const {
      reply, react,
      autorNumber, autorNome,
      args, prefixoUsado, comandoNome,
      conn,
      eGrupo, nomeGrupo,
    } = ctx

    const texto = (args || []).join(' ').trim()

    await react('💡')

    // ── sem sugestão → instrução ┣━━━━━━━━━━━━━━
    if (!texto) {
      return reply([
        `╭━━━〔 💡 *SUGESTÃO* 〕━━━╮`,
        `┃`,
        `├› Tem uma ideia pra melhorar`,
        `├› o *Rayssa MD*? Manda bala!`,
        `┃`,
        `├› *${prefixoUsado}${comandoNome} <sua sugestão>*`,
        `┃`,
        `├› Ex: ${prefixoUsado}${comandoNome} seria top um`,
        `├› comando de previsão do tempo`,
        `┃`,
        `╰┣━━━━━━━━━━━━━━╯`,
      ].join('\n'))
    }

    if (texto.length > 800) {
      return reply(`🩷 Sugestão muito longa. Máximo de *800 caracteres*.`)
    }

    const local = eGrupo ? `grupo *${nomeGrupo}*` : `privado`
    const donoPrincipal = getDonoPrincipal()
    const donojid = donoPrincipal ? `${donoPrincipal}@s.whatsapp.net` : null

    // ── salva no banco ┣━━━━━━━━━━━━━━
    try {
      salvarSugestao({
        autorJid: `${autorNumber}@s.whatsapp.net`,
        numero:   String(autorNumber || ''),
        nome:     String(autorNome   || ''),
        texto,
        local:    eGrupo ? (nomeGrupo || 'grupo') : 'privado',
      })
    } catch {}

    // ── encaminha ao dono ┣━━━━━━━━━━━━━━
    if (donojid) {
      await conn.sendMessage(donojid, {
        text: [
          `[ 💡 Sugestão ]`,
          `*De:* wa.me/${autorNumber}`,
          `${autorNome} sugeriu no ${local} ↴`,
          ``,
          texto,
        ].join('\n'),
      })
    }

    return reply(
      `✅ _Sugestão enviada ao dono do bot!_\n` +
      `_Não é garantia que vai rolar, mas vai ser lida 🩷_`
    )
  },
}
