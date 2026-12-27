import axios from "axios";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — vip/noticias/copahoje.js
//   Jogos da Copa do Mundo de hoje / ao vivo ⚽🏆
//   Formatação detalhada, traduzido PT-BR, bandeiras
// ════════════════════════════════════════════════════════

import { isVipGrupo } from '../../../sistemas/vip.js';
import { TOKEN_CP } from '../../../config/tokens.js';
const TOKEN = TOKEN_CP;

const API_URL = `https://api.cloudpaniel.com.br/api/copa/ao-vivo?Token=${TOKEN}`
const TIMEOUT = 12_000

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

function fmtHora(str) {
  if (!str) return '—'
  const d = new Date(str)
  if (isNaN(d)) return str
  return d.toLocaleTimeString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    hour: '2-digit', minute: '2-digit',
  })
}

function fmtDataCompleta(str) {
  if (!str) return '—'
  const d = new Date(str)
  if (isNaN(d)) return str
  return d.toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

// ─── Tipo de gol label ────────────────────────────────
function tipoGolLabel(tipo) {
  const t = (tipo || '').toLowerCase()
  if (t === 'pen' || t === 'penalty')   return ' _(P)_'
  if (t === 'og'  || t === 'own_goal')  return ' _(contra)_'
  return ''
}

// ─── Formatar jogos ───────────────────────────────────
function formatarJogos(jogos) {
  const SEP  = '┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄'
  let out = ''

  for (const j of jogos) {
    const flag_c   = bandeira(j.casa)
    const flag_v   = bandeira(j.visitante)
    const nomeCasa = tradSel(j.casa)
    const nomeVis  = tradSel(j.visitante)
    const pl_c     = j.casa_placar      ?? '—'
    const pl_v     = j.visitante_placar ?? '—'

    // Status
    let statusEmoji = '⏳'
    let statusLabel = 'Agendado'
    if (j.ao_vivo && !j.encerrado) {
      statusEmoji = '🔴'
      statusLabel = j.minuto_atual ? `AO VIVO — ${j.minuto_atual}'` : 'AO VIVO'
    } else if (j.encerrado) {
      statusEmoji = '✅'
      statusLabel = 'Encerrado'
    }

    out += `${statusEmoji} *${statusLabel}*\n`
    out += `${flag_c} *${nomeCasa}*  ${pl_c} × ${pl_v}  *${nomeVis}* ${flag_v}\n`

    if (j.fase)    out += `🏆 ${j.fase}\n`
    if (j.estadio) out += `🏟️ ${j.estadio}${j.cidade ? ` — ${j.cidade}` : ''}\n`
    if (j.data)    out += `🕐 ${j.ao_vivo || j.encerrado ? fmtHora(j.data) : fmtDataCompleta(j.data)}\n`

    // Gols se disponíveis
    const gols = j.gols || []
    if (gols.length) {
      const golsCasa  = gols.filter(g => {
        const og = (g.tipo || g.type || '').toLowerCase()
        const og_flag = og === 'og' || og === 'own_goal'
        return og_flag ? (g.time || g.team) === j.visitante : (g.time || g.team) === j.casa
      })
      const golsVisit = gols.filter(g => {
        const og = (g.tipo || g.type || '').toLowerCase()
        const og_flag = og === 'og' || og === 'own_goal'
        return og_flag ? (g.time || g.team) === j.casa : (g.time || g.team) === j.visitante
      })

      if (golsCasa.length) {
        const lista = golsCasa.map(g => `${g.jogador || g.nome || '?'} *${g.minuto || g.tempo || '?'}'*${tipoGolLabel(g.tipo || g.type)}`).join(', ')
        out += `⚽ ${nomeCasa}: ${lista}\n`
      }
      if (golsVisit.length) {
        const lista = golsVisit.map(g => `${g.jogador || g.nome || '?'} *${g.minuto || g.tempo || '?'}'*${tipoGolLabel(g.tipo || g.type)}`).join(', ')
        out += `⚽ ${nomeVis}: ${lista}\n`
      }
    }

    // Cartões
    const cartoes = j.cartoes || []
    if (cartoes.length) {
      const amarelos = cartoes.filter(c => {
        const t = (c.tipo || c.type || '').toLowerCase()
        return t.includes('yellow') || t.includes('amarelo')
      })
      const vermelhos = cartoes.filter(c => {
        const t = (c.tipo || c.type || '').toLowerCase()
        return t.includes('red') || t.includes('vermelho')
      })
      if (amarelos.length)  out += `🟨 ${amarelos.length} amarelo(s)\n`
      if (vermelhos.length) out += `🟥 ${vermelhos.length} vermelho(s)\n`
    }

    out += SEP + '\n'
  }

  return out
}

export default {
  nome:    'copahoje',
  aliases: ['jogoshoje', 'copaaovivo', 'copavip'],
  desc:    'Jogos da Copa do Mundo de hoje e ao vivo ⚽',
  categoria: 'vip',

  async executar(ctx) {
    const grupoEhVip = ctx.eGrupo && isVipGrupo(ctx.jid)
    if (!ctx.ePremium && !ctx.eDono && !grupoEhVip)
      return ctx.reply(
        `🩷 Este comando é exclusivo para usuários *💎 VIP* ou grupos VIP.\n` +
        `Use \`${ctx.prefixo}lojaray\` para adquirir um plano.`
      )

    await ctx.react('⚽')

    try {
      const { data } = await axios.get(API_URL, { timeout: TIMEOUT })

      if (!data.ok) {
        await ctx.react('❌')
        return ctx.reply('❌ Erro ao buscar os jogos da Copa do Mundo.')
      }

      if (!data.jogos || data.jogos.length === 0) {
        await ctx.react('😴')
        const hoje = new Date().toLocaleDateString('pt-BR', {
          timeZone: 'America/Sao_Paulo',
          weekday: 'long', day: '2-digit', month: '2-digit',
        })
        return ctx.reply(
          `🏆 *${data.competicao || 'Copa do Mundo FIFA'}*\n\n` +
          `📅 ${hoje.charAt(0).toUpperCase() + hoje.slice(1)}\n\n` +
          `😴 Não há jogos programados para *hoje*.\n\n` +
          `_© Muylouco Labs · Rayssa MD 🩷_`
        )
      }

      const total     = data.jogos.length
      const aoVivoN   = data.jogos.filter(j => j.ao_vivo && !j.encerrado).length
      const encerrad  = data.jogos.filter(j => j.encerrado).length
      const agendados = total - aoVivoN - encerrad
      const totalGols = data.jogos.reduce((acc, j) => acc + ((j.casa_placar ?? 0) + (j.visitante_placar ?? 0)), 0)

      const hoje = new Date().toLocaleDateString('pt-BR', {
        timeZone: 'America/Sao_Paulo',
        weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric',
      })

      let msg  = `🏆 *${data.competicao || 'Copa do Mundo FIFA'}*\n`
      msg     += `📅 ${hoje.charAt(0).toUpperCase() + hoje.slice(1)}\n`
      msg     += `\n`
      msg     += `📊 *Hoje:* ${total} jogo(s)`
      if (aoVivoN > 0)  msg += ` | 🔴 *${aoVivoN} ao vivo*`
      if (encerrad > 0) msg += ` | ✅ ${encerrad} encerrado(s)`
      if (agendados > 0) msg += ` | ⏳ ${agendados} aguardando`
      if (totalGols > 0) msg += `\n⚽ Gols marcados hoje: *${totalGols}*`
      msg     += `\n\n`
      msg     += formatarJogos(data.jogos)
      msg     += `\n_© Muylouco Labs · Rayssa MD 🩷_`

      await ctx.reply(msg)
      await ctx.react('✅')
    } catch (e) {
      await ctx.react('❌')
      ctx.reply(`❌ Erro ao consultar os jogos: _${e.message}_`)
    }
  },
}
