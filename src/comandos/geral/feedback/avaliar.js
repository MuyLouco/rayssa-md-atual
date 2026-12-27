import { estrelas, labelNota, existeAvaliacao, salvarAvaliacao, diasDesdeAvaliacao, resetarContador } from "../../../banco/feedback.js";
import { botoesAtivos, enviarBotoes, enviarBottomSheet, btn } from "../../../ajudantes/botoes.js";
import { modoTexto } from "../../../ajudantes/sessao_escolha.js";
import { getDonoPrincipal } from "../../../banco/db.js";

/**
 * ══════════════════════════════════════════════════════
 *  RAYSSA MD — comandos/geral/feedback/avaliar.js
 *
 *  !avaliar / !avalie / !avaliacao
 *  Sistema de avaliação por nota (0-5) com notificação
 *  ao dono. Adaptado da Rayssa MD → estilo Rayssa.
 * ══════════════════════════════════════════════════════
 */

// ── cooldown entre avaliações ┣━━━━━━━━━━━━━━
const COOLDOWN_DIAS = 7

// ── instrução (fallback sem botões) ┣━━━━━━━━━━━━━━

function msgInstrucao(prefixo, nome) {
  return [
    `╭━━━〔 🩷 *AVALIE O BOT* 〕━━━╮`,
    `┃`,
    `├› Manda sua nota de *0 a 5*:`,
    `┃`,
    `├› ${prefixo}${nome} 5  →  🩷🩷🩷🩷🩷 Perfeito`,
    `├› ${prefixo}${nome} 4  →  🩷🩷🩷🩷🫙 Muito bom`,
    `├› ${prefixo}${nome} 3  →  🩷🩷🩷🫙🫙 Bom`,
    `├› ${prefixo}${nome} 2  →  🩷🩷🫙🫙🫙 Ruim`,
    `├› ${prefixo}${nome} 1  →  🩷🫙🫙🫙🫙 Muito ruim`,
    `├› ${prefixo}${nome} 0  →  🫙🫙🫙🫙🫙 Péssimo`,
    `┃`,
    `╰┣━━━━━━━━━━━━━━╯`,
  ].join('\n')
}

// ── módulo ┣━━━━━━━━━━━━━━

export default {
  nome:      'avaliar',
  aliases:   ['avalie', 'avaliacao', 'avaliar'],
  desc:      'Avalie a Rayssa MD de 0 a 5 🩷',
  categoria: 'geral',

  executar: async (ctx) => {
    const {
      reply, react,
      autorNumber, autorNome,
      args, prefixoUsado, comandoNome,
      conn, from,
    } = ctx

    const autorJid = `${autorNumber}@s.whatsapp.net`
    const q        = (args || [])[0]

    await react('🩷')

    // ── sem args → instrução ┣━━━━━━━━━━━━━━
    if (!q) {
      if (!modoTexto(ctx)) {
        return enviarBottomSheet(ctx, {
          body:      `${autorNome}, tá gostando do *Rayssa MD*? 🩷\nAvalie abaixo e nos ajude a melhorar sua experiência!`,
          footer:    '© Muylouco Labs • Rayssa MD 🩷',
          listTitle: '⭐ Toque para avaliar',
          sections:  [
            {
              title: '𝐒𝐮𝐚 𝐚𝐯𝐚𝐥𝐢𝐚𝐜̧𝐚̃𝐨',
              rows: [
                { title: '★★★★★  𝐏𝐞𝐫𝐟𝐞𝐢𝐭𝐨',    description: '5 estrelas — Amei tudo!',                    id: `${prefixoUsado}${comandoNome} 5` },
                { title: '★★★★☆  𝐌𝐮𝐢𝐭𝐨 𝐛𝐨𝐦',   description: '4 estrelas — Gostei bastante!',               id: `${prefixoUsado}${comandoNome} 4` },
                { title: '★★★☆☆  𝐁𝐨𝐦',         description: '3 estrelas — Tá bom, mas dá pra melhorar.',   id: `${prefixoUsado}${comandoNome} 3` },
                { title: '★★☆☆☆  𝐑𝐮𝐢𝐦',        description: '2 estrelas — Tô decepcionado.',               id: `${prefixoUsado}${comandoNome} 2` },
                { title: '★☆☆☆☆  𝐌𝐮𝐢𝐭𝐨 𝐫𝐮𝐢𝐦',  description: '1 estrela  — Péssima experiência.',          id: `${prefixoUsado}${comandoNome} 1` },
              ],
            },
          ],
        })
      }
      return reply(msgInstrucao(prefixoUsado, comandoNome))
    }

    // ── valida nota ┣━━━━━━━━━━━━━━
    const nota = Number(q)
    if (isNaN(nota) || !Number.isInteger(nota) || nota < 0 || nota > 5) {
      return reply(
        `🩷 Nota inválida. Usa um número inteiro de *0 a 5*, tipo:\n` +
        `*${prefixoUsado}${comandoNome} 4*`
      )
    }

    // ── cooldown ┣━━━━━━━━━━━━━━
    if (existeAvaliacao(autorJid)) {
      const dias = diasDesdeAvaliacao(autorJid)
      if (dias < COOLDOWN_DIAS) {
        const faltam = COOLDOWN_DIAS - dias
        return reply(
          `🩷 Você já avaliou recentemente.\n` +
          `Poderá avaliar de novo em *${faltam} dia${faltam !== 1 ? 's' : ''}* 📅`
        )
      }
    }

    // ── salva ┣━━━━━━━━━━━━━━
    salvarAvaliacao(autorJid, nota)
    resetarContador(autorJid)

    // ── resposta ao usuário ┣━━━━━━━━━━━━━━
    await reply([
      `╭━━━〔 🩷 *AVALIAÇÃO ENVIADA* 〕━━━╮`,
      `┃`,
      `├› ${estrelas(nota)}  *${labelNota(nota)}*`,
      `┃`,
      `├› Valeu, *${autorNome}*! 🌵`,
      `├› A gente tá sempre de olho no feedback.`,
      `┃`,
      `├› Quer deixar um comentário também?`,
      `├› Use *${prefixoUsado}comentar <texto>*`,
      `┃`,
      `╰┣━━━━━━━━━━━━━━╯`,
    ].join('\n'))

    // ── notifica o dono ┣━━━━━━━━━━━━━━
    const donoPrincipal = getDonoPrincipal()
    const donojid = donoPrincipal ? `${donoPrincipal}@s.whatsapp.net` : null
    if (donojid) {
      await conn.sendMessage(donojid, {
        text: [
          `[ 🩷 Avaliação ]`,
          `*De:* wa.me/${autorNumber}`,
          `${autorNome} avaliou o bot ↴`,
          `${estrelas(nota)}  ${nota} estrela${nota !== 1 ? 's' : ''} — ${labelNota(nota)}`,
        ].join('\n'),
      })
    }
  },
}
