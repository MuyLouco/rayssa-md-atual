import { wrapReply } from "../../../nucleo/ui_visual.js";
import { listAluguelClientes, listAluguelDono, formatarTempo } from "../../../sistemas/aluguel.js";
import { nomeDoGrupo } from "../../../ajudantes/numero_exib.js";
import { resolverNumeroReal } from "../../../ajudantes/resolver_lid.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — dono/aluguel/lastrent.js
//   !lastrent → Top 3 grupos com aluguel mais próximo de acabar
//   Igual ao lastrent da Rayssa Bot
// ════════════════════════════════════════════════════════

export default {
  nome:      'lastrent',
  aliases:   ['expirandoaluguel', 'rentlast'],
  apenasDono: true,

  executar: async (ctx) => {
    if (!ctx.eDono) return ctx.reply(wrapReply('👑 Este comando é exclusivo do meu dono.'))

    const clientes = listAluguelClientes()
    const dono     = listAluguelDono()
    const todos    = [...clientes, ...dono]

    if (!todos.length) {
      return ctx.reply(wrapReply('🩷 Nenhum grupo no aluguel ainda.'))
    }

    // Ordena crescente por horas (vai expirar primeiro)
    const ordenado = [...todos].sort((a, b) => a.horas - b.horas)
    const top      = ordenado.slice(0, 3)
    const sep      = '─'.repeat(28)

    let txt =
      `╭━━━ ⏰ 𝐀𝐋𝐔𝐆𝐔𝐄𝐋 𝐏𝐑𝐎́𝐗𝐈𝐌𝐎 𝐃𝐄 𝐄𝐗𝐏𝐈𝐑𝐀𝐑\n` +
      `├› Top ${top.length} grupo${top.length !== 1 ? 's' : ''} mais próximos de acabar\n` +
      `╰━━━\n\n`

    const mentions = []
    for (let i = 0; i < top.length; i++) {
      const r = top[i]
      const tempo = formatarTempo(r.horas)

      let clienteLinha = '_(dono)_'
      if (r.cliente) {
        const numeroReal = await resolverNumeroReal(ctx.conn, r.group_jid, r.cliente)
        if (numeroReal) {
          mentions.push(`${numeroReal}@s.whatsapp.net`)
          clienteLinha = `@${numeroReal} (wa.me/${numeroReal})`
        } else {
          clienteLinha = 'ID interno (não resolvido)'
        }
      }

      txt += `${sep}\n`
      txt += `*${i + 1}.* ${nomeDoGrupo(r.group_jid, r.nome_grupo)}\n`
      txt += `├› ⏳ Restante: *${tempo}*\n`
      txt += `├› 👤 Cliente: ${clienteLinha}\n`
      txt += `├› 🗑️ \`!delrent ${i + 1}\`\n`
    }

    txt += `${sep}\n\n_© Muylouco Labs · Rayssa MD 🩷_`

    return ctx.reply(wrapReply(txt), { mentions })
  }
}
