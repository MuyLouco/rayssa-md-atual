import axios from "axios";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — vip/noticias/jogoscopa.js
//   Tabela de jogos da Copa — todos ou por data DD/MM
//   Formatação detalhada, traduzido PT-BR, bandeiras
// ════════════════════════════════════════════════════════

import { isVipGrupo } from '../../../sistemas/vip.js';
import { TOKEN_CP } from '../../../config/tokens.js';
const TOKEN = TOKEN_CP;

const TIMEOUT = 12_000

const URL_TODOS = `https://api.cloudpaniel.com.br/api/copa/jogos?Token=${TOKEN}`
const URL_DATA  = (data) =>
  `https://api.cloudpaniel.com.br/api/copa/jogos?data=${encodeURIComponent(data)}&Token=${TOKEN}`

// ─── Tradução de seleções ─────────────────────────────
const SELECOES = {
  'Brazil':        'Brasil',        'Argentina':    'Argentina',
  'France':        'França',        'Germany':      'Alemanha',
  'England':       'Inglaterra',    'Spain':        'Espanha',
  'Portugal':      'Portugal',      'Italy':        'Itália',
  'Netherlands':   'Holanda',       'Belgium':      'Bélgica',
  'Croatia':       'Croácia',       'Uruguay':      'Uruguai',
  'Colombia':      'Colômbia',      'Mexico':       'México',
  'United States': 'Estados Unidos','Japan':        'Japão',
  'South Korea':   'Coreia do Sul', 'Morocco':      'Marrocos',
  'Senegal':       'Senegal',       'Ghana':        'Gana',
  'Cameroon':      'Camarões',      'Tunisia':      'Tunísia',
  'Nigeria':       'Nigéria',       'Australia':    'Austrália',
  'Saudi Arabia':  'Arábia Saudita','Qatar':        'Catar',
  'Ecuador':       'Equador',       'Poland':       'Polônia',
  'Switzerland':   'Suíça',         'Wales':        'País de Gales',
  'Serbia':        'Sérvia',        'Denmark':      'Dinamarca',
  'South Africa':  'África do Sul', 'Canada':       'Canadá',
  'Costa Rica':    'Costa Rica',    'Panama':       'Panamá',
  'Peru':          'Peru',          'Chile':        'Chile',
  'Bolivia':       'Bolívia',       'Venezuela':    'Venezuela',
  'Paraguay':      'Paraguai',      'Algeria':      'Argélia',
  'Egypt':         'Egito',         'Ivory Coast':  'Costa do Marfim',
  'DR Congo':      'Rep. Dem. do Congo',
  'Iran':          'Irã',           'Iraq':         'Iraque',
}
const tradSel = (nome) => (!nome ? '—' : SELECOES[nome] || nome)

// ─── Bandeiras ────────────────────────────────────────
const BANDEIRAS = {
  'Brazil':        '🇧🇷', 'Argentina':    '🇦🇷', 'France':       '🇫🇷',
  'Germany':       '🇩🇪', 'England':      '🏴󠁧󠁢󠁥󠁮󠁧󠁿', 'Spain':        '🇪🇸',
  'Portugal':      '🇵🇹', 'Italy':        '🇮🇹', 'Netherlands':  '🇳🇱',
  'Belgium':       '🇧🇪', 'Croatia':      '🇭🇷', 'Uruguay':      '🇺🇾',
  'Colombia':      '🇨🇴', 'Mexico':       '🇲🇽', 'United States':'🇺🇸',
  'Japan':         '🇯🇵', 'South Korea':  '🇰🇷', 'Morocco':      '🇲🇦',
  'Senegal':       '🇸🇳', 'Ghana':        '🇬🇭', 'Cameroon':     '🇨🇲',
  'Tunisia':       '🇹🇳', 'Nigeria':      '🇳🇬', 'Australia':    '🇦🇺',
  'Saudi Arabia':  '🇸🇦', 'Qatar':        '🇶🇦', 'Ecuador':      '🇪🇨',
  'Poland':        '🇵🇱', 'Switzerland':  '🇨🇭', 'Wales':        '🏴󠁧󠁢󠁷󠁬󠁳󠁿',
  'Serbia':        '🇷🇸', 'Denmark':      '🇩🇰', 'South Africa': '🇿🇦',
  'Canada':        '🇨🇦', 'Costa Rica':   '🇨🇷', 'Panama':       '🇵🇦',
  'Peru':          '🇵🇪', 'Chile':        '🇨🇱', 'Bolivia':      '🇧🇴',
  'Venezuela':     '🇻🇪', 'Paraguay':     '🇵🇾',
}
const bandeira = (nome) => BANDEIRAS[nome] || '🏳️'

function fmtData(str) {
  if (!str) return '—'
  const d = new Date(str)
  if (isNaN(d)) return str
  return d.toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    weekday: 'short', day: '2-digit', month: '2-digit',
    hour: '2-digit', minute: '2-digit',
  })
}

function fmtSoData(str) {
  if (!str) return '—'
  const d = new Date(str)
  if (isNaN(d)) return str
  return d.toLocaleDateString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric',
  })
}

// ─── Tipo de gol label ────────────────────────────────
function tipoGolLabel(tipo) {
  const t = (tipo || '').toLowerCase()
  if (t === 'pen' || t === 'penalty')  return ' _(P)_'
  if (t === 'og'  || t === 'own_goal') return ' _(contra)_'
  return ''
}

// ─── Formatar lista de jogos ──────────────────────────
function formatarJogos(jogos, agruparPorFase = true) {
  const SEP = '┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄'
  let out = ''

  // Agrupar por fase se houver mais de uma
  const porFase = {}
  for (const j of jogos) {
    const fase = j.fase || j.rodada || 'Fase de Grupos'
    if (!porFase[fase]) porFase[fase] = []
    porFase[fase].push(j)
  }

  const fases  = Object.keys(porFase)
  const temFase = fases.length > 1 && agruparPorFase

  for (const [fase, lista] of Object.entries(porFase)) {
    if (temFase) out += `🎯 *${fase}*\n`

    for (const j of lista) {
      const flag_c   = bandeira(j.casa)
      const flag_v   = bandeira(j.visitante)
      const nomeCasa = tradSel(j.casa)
      const nomeVis  = tradSel(j.visitante)
      const pl_c     = j.casa_placar      ?? '—'
      const pl_v     = j.visitante_placar ?? '—'

      // Status
      let statusEmoji, statusLabel
      if (j.ao_vivo && !j.encerrado) {
        statusEmoji = '🔴'
        statusLabel = j.minuto_atual ? `AO VIVO ${j.minuto_atual}'` : 'AO VIVO'
      } else if (j.encerrado) {
        statusEmoji = '✅'
        statusLabel = 'Encerrado'
      } else {
        statusEmoji = '⏳'
        statusLabel = 'Agendado'
      }

      // Linha principal com placar ou "vs"
      const placarStr = (j.ao_vivo || j.encerrado) ? `*${pl_c}* × *${pl_v}*` : 'vs'
      out += `${statusEmoji} ${flag_c} *${nomeCasa}* ${placarStr} *${nomeVis}* ${flag_v}\n`
      out += `   ${statusLabel}`
      if (j.data)    out += ` | 🕐 ${fmtData(j.data)}`
      out += '\n'
      if (j.estadio) out += `   🏟️ ${j.estadio}${j.cidade ? ` — ${j.cidade}` : ''}\n`

      // Gols se encerrado ou ao vivo e tiver dados
      const gols = j.gols || []
      if (gols.length && (j.ao_vivo || j.encerrado)) {
        const golsCasa  = gols.filter(g => {
          const og = (g.tipo || g.type || '').toLowerCase() === 'og' || (g.tipo || g.type || '').toLowerCase() === 'own_goal'
          return og ? (g.time || g.team) === j.visitante : (g.time || g.team) === j.casa
        })
        const golsVisit = gols.filter(g => {
          const og = (g.tipo || g.type || '').toLowerCase() === 'og' || (g.tipo || g.type || '').toLowerCase() === 'own_goal'
          return og ? (g.time || g.team) === j.casa : (g.time || g.team) === j.visitante
        })
        if (golsCasa.length) {
          const lista = golsCasa.map(g => `${g.jogador || g.nome || '?'} *${g.minuto || g.tempo || '?'}'*${tipoGolLabel(g.tipo || g.type)}`).join(', ')
          out += `   ⚽ ${nomeCasa}: ${lista}\n`
        }
        if (golsVisit.length) {
          const lista = golsVisit.map(g => `${g.jogador || g.nome || '?'} *${g.minuto || g.tempo || '?'}'*${tipoGolLabel(g.tipo || g.type)}`).join(', ')
          out += `   ⚽ ${nomeVis}: ${lista}\n`
        }
      }

      out += SEP + '\n'
    }

    if (temFase) out += '\n'
  }

  return out.trimEnd()
}

export default {
  nome:    'jogoscopa',
  aliases: ['copadate', 'copadia', 'jogoscopadia', 'tabelacopa'],
  desc:    'Tabela de jogos da Copa do Mundo ⚽ (todos ou por data DD/MM)',
  categoria: 'vip',

  async executar(ctx) {
    const grupoEhVip = ctx.eGrupo && isVipGrupo(ctx.jid)
    if (!ctx.ePremium && !ctx.eDono && !grupoEhVip)
      return ctx.reply(
        `🩷 Este comando é exclusivo para usuários *💎 VIP* ou grupos VIP.\n` +
        `Use \`${ctx.prefixo}lojaray\` para adquirir um plano.`
      )

    const arg = (ctx.args[0] || '').trim()

    // ── Modo com data específica (DD/MM) ──
    if (arg) {
      if (!/^\d{1,2}\/\d{1,2}$/.test(arg))
        return ctx.reply(
          `❌ Formato inválido. Use *DD/MM*.\n` +
          `Exemplo: \`${ctx.prefixo}jogoscopa 15/06\``
        )

      const partes = arg.split('/')
      const dia    = String(partes[0]).padStart(2, '0')
      const mes    = String(partes[1]).padStart(2, '0')
      const ano    = new Date().getFullYear()
      const data   = `${ano}-${mes}-${dia}`
      const dataFmt = new Date(`${data}T12:00:00`).toLocaleDateString('pt-BR', {
        timeZone: 'America/Sao_Paulo',
        weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric',
      })

      await ctx.react('⚽')

      try {
        const { data: res } = await axios.get(URL_DATA(data), { timeout: TIMEOUT })

        if (!res.ok) {
          await ctx.react('❌')
          return ctx.reply(`❌ Erro ao buscar os jogos.\n_${res.message || ''}_`)
        }

        if (!res.jogos || res.jogos.length === 0) {
          await ctx.react('😴')
          return ctx.reply(
            `🏆 *${res.competicao || 'Copa do Mundo FIFA'}*\n\n` +
            `📅 ${dataFmt.charAt(0).toUpperCase() + dataFmt.slice(1)}\n\n` +
            `⚽ Nenhum jogo encontrado para esta data.\n\n` +
            `_© Muylouco Labs · Rayssa MD 🩷_`
          )
        }

        const encerrados = res.jogos.filter(j => j.encerrado).length
        const aoVivoN    = res.jogos.filter(j => j.ao_vivo && !j.encerrado).length
        const totalGols  = res.jogos.reduce((a, j) => a + ((j.casa_placar ?? 0) + (j.visitante_placar ?? 0)), 0)

        let msg  = `🏆 *${res.competicao || 'Copa do Mundo FIFA'}*\n`
        msg     += `📅 ${dataFmt.charAt(0).toUpperCase() + dataFmt.slice(1)}\n`
        msg     += `⚽ ${res.jogos.length} jogo(s)`
        if (aoVivoN > 0)    msg += ` | 🔴 ${aoVivoN} ao vivo`
        if (encerrados > 0) msg += ` | ✅ ${encerrados} encerrado(s)`
        if (totalGols > 0)  msg += ` | ⚽ ${totalGols} gols`
        msg += '\n\n'
        msg     += formatarJogos(res.jogos)
        msg     += `\n\n_© Muylouco Labs · Rayssa MD 🩷_`

        await ctx.reply(msg)
        await ctx.react('✅')
      } catch (e) {
        await ctx.react('❌')
        ctx.reply(`❌ Erro ao consultar: _${e.message}_`)
      }
      return
    }

    // ── Modo sem arg → TODOS os jogos ──
    await ctx.react('⚽')

    try {
      const { data: res } = await axios.get(URL_TODOS, { timeout: TIMEOUT })

      if (!res.ok) {
        await ctx.react('❌')
        return ctx.reply('❌ Erro ao buscar os jogos da Copa.')
      }

      if (!res.jogos || res.jogos.length === 0) {
        await ctx.react('😴')
        return ctx.reply(
          `🏆 *${res.competicao || 'Copa do Mundo FIFA'}*\n\n` +
          `⚽ Nenhum jogo encontrado na tabela.\n\n` +
          `_© Muylouco Labs · Rayssa MD 🩷_`
        )
      }

      const encerrados  = res.jogos.filter(j => j.encerrado).length
      const aoVivoN     = res.jogos.filter(j => j.ao_vivo && !j.encerrado).length
      const agendados   = res.jogos.length - encerrados - aoVivoN
      const totalGols   = res.jogos.reduce((a, j) => a + ((j.casa_placar ?? 0) + (j.visitante_placar ?? 0)), 0)
      const temporada   = res.temporada ? ` — ${res.temporada}` : ''

      let msg  = `🏆 *${res.competicao || 'Copa do Mundo FIFA'}*${temporada}\n`
      msg     += `📊 *Tabela Completa:* ${res.jogos.length} partidas`
      if (aoVivoN > 0)    msg += ` | 🔴 ${aoVivoN} ao vivo`
      if (encerrados > 0) msg += ` | ✅ ${encerrados} encerrados`
      if (agendados > 0)  msg += ` | ⏳ ${agendados} agendados`
      if (totalGols > 0)  msg += `\n⚽ Total de gols marcados: *${totalGols}*`
      msg += '\n\n'

      // Dividir por datas se forem muitos jogos
      if (res.jogos.length > 10) {
        const porData = {}
        for (const j of res.jogos) {
          const dt = j.data ? new Date(j.data).toLocaleDateString('pt-BR', {
            timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit',
          }) : 'Sem data'
          if (!porData[dt]) porData[dt] = []
          porData[dt].push(j)
        }

        for (const [dt, jogos] of Object.entries(porData)) {
          const encD = jogos.filter(j => j.encerrado).length
          const avD  = jogos.filter(j => j.ao_vivo && !j.encerrado).length
          msg += `📅 *${dt}* — ${jogos.length} jogo(s)`
          if (encD > 0) msg += ` ✅${encD}`
          if (avD > 0)  msg += ` 🔴${avD}`
          msg += '\n'
          msg += formatarJogos(jogos, false) + '\n\n'
        }
      } else {
        msg += formatarJogos(res.jogos)
      }

      msg += `\n_© Muylouco Labs · Rayssa MD 🩷_`

      await ctx.reply(msg)
      await ctx.react('✅')
    } catch (e) {
      await ctx.react('❌')
      ctx.reply(`❌ Erro ao consultar: _${e.message}_`)
    }
  },
}
