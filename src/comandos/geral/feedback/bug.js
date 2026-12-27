import { getDonoPrincipal } from "../../../banco/db.js";
import { salvarBug } from "../../../banco/feedback.js";

/**
 * ══════════════════════════════════════════════════════
 *  RAYSSA MD — comandos/geral/feedback/bug.js
 *
 *  !bug / !reportar
 *  Envia relato de bug diretamente para o dono do bot.
 * ══════════════════════════════════════════════════════
 */

export default {
  nome:      'bug',
  aliases:   ['bug', 'reportar'],
  desc:      'Reporte um bug ao dono do bot 🐛',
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

    await react('🐛')

    // ── sem descrição → instrução ┣━━━━━━━━━━━━━━
    if (!texto) {
      return reply([
        `╭━━━〔 🐛 *REPORTAR BUG* 〕━━━╮`,
        `┃`,
        `├› Encontrou algum problema?`,
        `├› Descreve o bug após o comando:`,
        `┃`,
        `├› *${prefixoUsado}${comandoNome} <descrição>*`,
        `┃`,
        `├› Ex: ${prefixoUsado}${comandoNome} o sticker`,
        `├› não tá funcionando com vídeo`,
        `┃`,
        `╰┣━━━━━━━━━━━━━━╯`,
      ].join('\n'))
    }

    if (texto.length > 800) {
      return reply(`🩷 Descrição muito longa. Máximo de *800 caracteres*.`)
    }

    const local = eGrupo ? `grupo *${nomeGrupo}*` : `privado`
    const donoPrincipal = getDonoPrincipal()
    const donojid = donoPrincipal ? `${donoPrincipal}@s.whatsapp.net` : null

    // ── salva no banco ┣━━━━━━━━━━━━━━
    try {
      salvarBug({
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
          `[ 🐛 Bug Report ]`,
          `*De:* wa.me/${autorNumber}`,
          `${autorNome} relatou no ${local} ↴`,
          ``,
          texto,
        ].join('\n'),
      })
    }

    return reply(
      `✅ _Bug reportado ao dono do bot!_\n` +
      `_Obrigado por ajudar a melhorar o *Rayssa MD* 🩷_`
    )
  },
}
