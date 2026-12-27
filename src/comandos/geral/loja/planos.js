import { getPlanosAluguel } from "../../../sistemas/aluguel.js";
import { PLANOS_VIP, PLANOS_VIPGP } from "../../../sistemas/vip.js";
import { MOEDA_ABREV, MOEDA_EMOJI } from "../../../sistemas/saldo.js";
import { wrapReply } from "../../../nucleo/ui_visual.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — geral/loja/planos.js
//   Mostra TODOS os planos disponíveis organizados:
//   - Aluguel do bot
//   - VIP de usuário
//   - VIP de grupo
//   - Pacotes de recarga (RC)
// ════════════════════════════════════════════════════════

const VALORES_RECARGA = [1, 2, 3, 5, 10, 15, 20, 25, 30, 40, 50, 60, 70, 80, 90, 100]
const SUPORTE_NUM     = String(process.env.SUPORTE_NUM || "559991412263").replace(/\D/g, "")

function linhaPlano(p, emoji) {
  return `├› ${emoji} *${p.label}* — ${MOEDA_EMOJI} ${p.precoRC} ${MOEDA_ABREV}  \`!${p._cmd} ${p.id}\``
}

function buildTexto(prefixo) {
  const p = prefixo || "!"
  const out = []

  out.push(`╭━━━ 📜 *TODOS OS PLANOS*`)
  out.push(`│`)
  out.push(`├› 💡 Pague com *${MOEDA_ABREV}* (1 ${MOEDA_ABREV} = R$ 1)`)
  out.push(`├› 💳 Recarregue com \`${p}recarga <valor>\``)
  out.push(`│`)

  // Aluguel
  out.push(`┣━━━ ⚡ *ALUGUEL DO BOT* (grupo)`)
  for (const pl of getPlanosAluguel()) {
    out.push(`├› ⚡ *${pl.label}* — ${MOEDA_EMOJI} ${pl.precoRC} ${MOEDA_ABREV}  \`${p}alugar ${pl.id}\``)
  }
  out.push(`│`)

  // VIP usuário
  out.push(`┣━━━ 💎 *VIP DE USUÁRIO*`)
  for (const pl of PLANOS_VIP) {
    out.push(`├› 💎 *${pl.label}* — ${MOEDA_EMOJI} ${pl.precoRC} ${MOEDA_ABREV}  \`${p}comprarvip ${pl.id}\``)
  }
  out.push(`│`)

  // VIP grupo
  out.push(`┣━━━ 👑 *VIP DE GRUPO*`)
  for (const pl of PLANOS_VIPGP) {
    out.push(`├› 👑 *${pl.label}* — ${MOEDA_EMOJI} ${pl.precoRC} ${MOEDA_ABREV}  \`${p}comprarvipgp ${pl.id}\``)
  }
  out.push(`│`)

  // Recarga
  out.push(`┣━━━ 🪙 *PACOTES DE RECARGA (${MOEDA_ABREV})*`)
  for (const v of VALORES_RECARGA) {
    out.push(`├› 🪙 *R$ ${v.toFixed(2)}* → ${v} ${MOEDA_ABREV}  \`${p}recarga ${v}\``)
  }
  out.push(`│`)

  out.push(`├› 💬 Suporte wa.me/${SUPORTE_NUM}`)
  out.push(`╰› 🩷 Rayssa MD`)
  return out.join("\n")
}

export default {
  nome:    "planos",
  aliases: ["precos", "preços", "tabela", "tabeladeplanos"],
  desc:    "Mostra todos os planos disponíveis (aluguel, VIP, recarga)",

  executar: async (ctx) => {
    const texto = buildTexto(ctx.prefixo)
    await ctx.reply(wrapReply(texto))
  },
}
