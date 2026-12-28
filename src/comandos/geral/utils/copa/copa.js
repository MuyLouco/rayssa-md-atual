import axios from "axios";
import { criarSessao, modoTexto, enviarMenuNumerico } from "../../../../ajudantes/sessao_escolha.js";
import { bold } from "../../../../nucleo/ui_visual.js";

// ═══════════════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/utils/copa/copa.js
//   Menu interativo da Copa do Mundo ⚽ — v2 (detalhado)
//   Lista interativa + fallback numérico (iOS/texto)
// ═══════════════════════════════════════════════════════════════════

import { btn, enviarBotoes, enviarBottomSheet, botoesAtivos } from '../../../../ajudantes/botoes.js';
import { CPK_TOKEN } from '../../../../config/tokens.js';
const TOKEN = CPK_TOKEN;
const BASE  = 'https://api.cloudpaniel.com.br/api/copa'

// ─── helpers visuais ─────────────────────────────────────────────────
const H    = (emoji, titulo) => `╭━━━ ${emoji} ${bold(titulo)}`
const SEP  = `┣━━━━━━━━━━━━━━`
const I    = (txt) => `├› ${txt}`
const FTR  = `╰› 🩷 Rayssa MD`
const linha = () => '│'

// ─── Formatar data/hora PT-BR ─────────────────────────────────────
function fmtData(str) {
  if (!str) return '—'
  const d = new Date(str)
  if (isNaN(d)) return str
  return d.toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day:    '2-digit',
    month:  '2-digit',
    year:   'numeric',
    hour:   '2-digit',
    minute: '2-digit',
  })
}

function fmtSoData(str) {
  if (!str) return '—'
  const d = new Date(str)
  if (isNaN(d)) return str
  return d.toLocaleDateString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
}

function fmtSoHora(str) {
  if (!str) return '—'
  const d = new Date(str)
  if (isNaN(d)) return str
  return d.toLocaleTimeString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    hour: '2-digit',
    minute: '2-digit',
  })
}

// ─── Tradução de seleções ─────────────────────────────────────────
const SELECOES = {
  'Brazil':        'Brasil',        'Argentina':      'Argentina',
  'France':        'França',        'Germany':        'Alemanha',
  'England':       'Inglaterra',    'Spain':          'Espanha',
  'Portugal':      'Portugal',      'Italy':          'Itália',
  'Netherlands':   'Holanda',       'Belgium':        'Bélgica',
  'Croatia':       'Croácia',       'Uruguay':        'Uruguai',
  'Colombia':      'Colômbia',      'Mexico':         'México',
  'United States': 'Estados Unidos','Japan':          'Japão',
  'South Korea':   'Coreia do Sul', 'Morocco':        'Marrocos',
  'Senegal':       'Senegal',       'Ghana':          'Gana',
  'Cameroon':      'Camarões',      'Tunisia':        'Tunísia',
  'Nigeria':       'Nigéria',       'Australia':      'Austrália',
  'Saudi Arabia':  'Arábia Saudita','Qatar':          'Catar',
  'Ecuador':       'Equador',       'Poland':         'Polônia',
  'Switzerland':   'Suíça',         'Wales':          'País de Gales',
  'Serbia':        'Sérvia',        'Denmark':        'Dinamarca',
  'South Africa':  'África do Sul', 'Canada':         'Canadá',
  'Costa Rica':    'Costa Rica',    'Panama':         'Panamá',
  'Honduras':      'Honduras',      'Jamaica':        'Jamaica',
  'Peru':          'Peru',          'Chile':          'Chile',
  'Bolivia':       'Bolívia',       'Venezuela':      'Venezuela',
  'Paraguay':      'Paraguai',      'Algeria':        'Argélia',
  'Egypt':         'Egito',         'Ivory Coast':    'Costa do Marfim',
  'DR Congo':      'Rep. Dem. do Congo',
  'Iran':          'Irã',           'Iraq':           'Iraque',
  'New Zealand':   'Nova Zelândia', 'Slovakia':       'Eslováquia',
  'Czech Republic':'Rep. Tcheca',   'Austria':        'Áustria',
  'Hungary':       'Hungria',       'Romania':        'Romênia',
  'Ukraine':       'Ucrânia',       'Sweden':         'Suécia',
  'Norway':        'Noruega',       'Finland':        'Finlândia',
  'Greece':        'Grécia',        'Turkey':         'Turquia',
  'Kosovo':        'Kosovo',        'Albania':        'Albânia',
  'Slovenia':      'Eslovênia',     'North Macedonia':'Macedônia do Norte',
  'Montenegro':    'Montenegro',    'Bosnia':         'Bósnia',
  'Bulgaria':      'Bulgária',      'Belarus':        'Bielorrússia',
  'Georgia':       'Geórgia',       'Armenia':        'Armênia',
  'Azerbaijan':    'Azerbaijão',    'Kazakhstan':     'Cazaquistão',
  'Uzbekistan':    'Uzbequistão',   'Indonesia':      'Indonésia',
  'Thailand':      'Tailândia',     'Vietnam':        'Vietnã',
  'China':         'China',         'India':          'Índia',
}
const tradSel = (nome) => (!nome ? '—' : SELECOES[nome] || nome)

// ─── Bandeiras ────────────────────────────────────────────────────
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
  'Venezuela':     '🇻🇪', 'Paraguay':     '🇵🇾', 'Algeria':      '🇩🇿',
  'Egypt':         '🇪🇬', 'Iran':         '🇮🇷', 'China':        '🇨🇳',
}
const bandeira = (nome) => BANDEIRAS[nome] || '🏳️'

// ─── Tradução de posições ─────────────────────────────────────────
const POSICOES = {
  'Goalkeeper':  'Goleiro',      'Defender':     'Defensor',
  'Midfielder':  'Meio-campo',   'Forward':      'Atacante',
  'Attacker':    'Atacante',     'Winger':       'Ponta',
  'Striker':     'Centroavante', 'Left Back':    'Lateral Esquerdo',
  'Right Back':  'Lateral Direito','Centre Back': 'Zagueiro',
  'Centre Midfielder': 'Meia Central',
  'Defensive Midfielder': 'Volante',
  'Attacking Midfielder': 'Meia Atacante',
}
const tradPos = (pos) => (!pos ? '' : POSICOES[pos] || pos)

// ─── Tradução de status de partida ───────────────────────────────
function statusPartida(j) {
  if (j.ao_vivo && !j.encerrado) return `🔴 *AO VIVO*${j.minuto_atual ? ` — ${j.minuto_atual}'` : ''}`
  if (j.encerrado) return '✅ *Encerrado*'
  return '⏳ Agendado'
}

// ─── Tradução de tipo de cartão ──────────────────────────────────
function tipoCartao(tipo) {
  if (!tipo) return 'Cartão'
  const t = tipo.toLowerCase()
  if (t.includes('yellow') || t.includes('amarelo')) return '🟨 Cartão Amarelo'
  if (t.includes('red') || t.includes('vermelho'))   return '🟥 Cartão Vermelho'
  if (t.includes('second') || t.includes('segundo')) return '🟨🟥 2º Amarelo'
  return `🃏 ${tipo}`
}

// ─── Definição das opções do menu ────────────────────────────────
const OPCOES = [
  { id: 'grupos',      emoji: '📊', label: 'Classificação por Grupos', desc: 'Tabela completa de cada grupo',           precisaArg: false },
  { id: 'jogos',       emoji: '📅', label: 'Tabela de Jogos',          desc: 'Todos os jogos / filtrar por data DD/MM', precisaArg: false },
  { id: 'hoje',        emoji: '🔴', label: 'Jogos de Hoje / Ao Vivo',  desc: 'Partidas acontecendo hoje',               precisaArg: false },
  { id: 'chaveamento', emoji: '🏆', label: 'Chaveamento / Mata-Mata',  desc: 'Fases eliminatórias da Copa',             precisaArg: false },
  { id: 'artilharia',  emoji: '🥇', label: 'Artilharia',               desc: 'Maiores goleadores da Copa',              precisaArg: false },
  { id: 'selecoes',    emoji: '🚩', label: 'Seleções Participantes',   desc: 'Todas as seleções da Copa',               precisaArg: false },
  { id: 'info',        emoji: 'ℹ️',  label: 'Informações da Copa',      desc: 'Dados gerais da competição',              precisaArg: false },
  {
    id: 'jogo', emoji: '⚽', label: 'Detalhes de Partida',
    desc: 'Estatísticas, gols, cartões de um jogo',
    precisaArg: true, uso: '{p}copa jogo <seleção>', ex: '{p}copa jogo Brasil',
  },
  {
    id: 'proximo', emoji: '⏭️', label: 'Próximo Jogo',
    desc: 'Próximo jogo de uma seleção',
    precisaArg: true, uso: '{p}copa proximo <seleção>', ex: '{p}copa proximo Argentina',
  },
  {
    id: 'partida', emoji: '📋', label: 'Partida Detalhada (ID)',
    desc: 'Detalhe completo por seleção ou ID',
    precisaArg: true, uso: '{p}copa partida <seleção ou ID>', ex: '{p}copa partida Brasil',
  },
  {
    id: 'escalacao', emoji: '📝', label: 'Escalação',
    desc: 'Escalação e formação de uma seleção',
    precisaArg: true, uso: '{p}copa escalacao <seleção ou ID>', ex: '{p}copa escalacao Brasil',
  },
  {
    id: 'elenco', emoji: '👥', label: 'Elenco / Convocados',
    desc: 'Jogadores convocados de uma seleção',
    precisaArg: true, uso: '{p}copa elenco <seleção>', ex: '{p}copa elenco Brasil',
  },
  {
    id: 'selecao', emoji: '🌎', label: 'Jogos da Seleção',
    desc: 'Histórico e próximos jogos de uma seleção',
    precisaArg: true, uso: '{p}copa selecao <seleção>', ex: '{p}copa selecao Portugal',
  },
]

// ─── Barras de progresso para estatísticas ────────────────────────
function barraEstat(valA, valB, total = 10) {
  const vA = parseFloat(valA) || 0
  const vB = parseFloat(valB) || 0
  const soma = vA + vB
  if (soma === 0) return { barraA: '─'.repeat(total / 2), barraB: '─'.repeat(total / 2) }
  const nA = Math.round((vA / soma) * total)
  const nB = total - nA
  return {
    barraA: '█'.repeat(nA) + '░'.repeat(total - nA),
    barraB: '░'.repeat(total - nB) + '█'.repeat(nB),
  }
}

// ─── execGrupos ───────────────────────────────────────────────────
async function execGrupos(ctx) {
  await ctx.react('⏳')
  try {
    const { data } = await axios.get(`${BASE}/grupos?Token=${TOKEN}`, { timeout: 20000 })
    if (!data.ok) {
      await ctx.react('❌')
      return ctx.reply([H('📊', 'CLASSIFICAÇÃO'), SEP, I('❌ Não foi possível obter os grupos.'), FTR].join('\n'))
    }

    let msg = H('📊', `GRUPOS — ${data.competicao || 'Copa do Mundo'}`) + '\n'
    if (data.temporada) msg += I(`📅 Temporada: *${data.temporada}*`) + '\n'
    msg += SEP + '\n'

    for (const g of (data.grupos || [])) {
      msg += `${linha()}\n`
      msg += I(`🏷️ *${g.grupo}*`) + '\n'
      msg += I(`   ${'Pos'.padEnd(3)} ${'Seleção'.padEnd(18)} Pts  J  V  E  D  GP  GC  SG`) + '\n'

      for (const c of (g.classificacao || [])) {
        const pos     = c.posicao === 1 ? '🥇' : c.posicao === 2 ? '🥈' : c.posicao === 3 ? '🥉' : `${c.posicao}° `
        const nome    = tradSel(c.selecao)
        const flag    = bandeira(c.selecao)
        const sg      = c.saldo >= 0 ? `+${c.saldo}` : String(c.saldo)
        const classi  = (c.classificado || c.avancou) ? ' ✅' : ''

        msg += I(`${pos} ${flag} *${nome}*${classi}`) + '\n'
        msg += I(`   Pts:*${c.pontos}* | J:${c.jogos} V:${c.vitorias} E:${c.empates} D:${c.derrotas} | GP:${c.gols_pro ?? c.gols_feitos ?? '?'} GC:${c.gols_contra ?? '?'} SG:${sg}`) + '\n'
      }
      msg += SEP + '\n'
    }

    if (data.legenda) {
      msg += `${linha()}\n`
      msg += I('✅ = Classificado') + '\n'
    }
    msg += FTR
    await ctx.reply(msg)
    await ctx.react('✅')
  } catch (e) {
    await ctx.react('❌')
    ctx.reply([H('📊', 'CLASSIFICAÇÃO'), SEP, I(`❌ Erro: _${e.message}_`), FTR].join('\n'))
  }
}

// ─── execJogos ────────────────────────────────────────────────────
async function execJogos(ctx, dataParam) {
  await ctx.react('⏳')

  let dataConvertida = null
  if (dataParam) {
    const match = dataParam.match(/^(\d{1,2})\/(\d{1,2})$/)
    if (match) {
      const dia = String(match[1]).padStart(2, '0')
      const mes = String(match[2]).padStart(2, '0')
      const ano = new Date().getFullYear()
      dataConvertida = `${ano}-${mes}-${dia}`
    } else {
      dataConvertida = dataParam
    }
  }

  try {
    const url = dataConvertida
      ? `${BASE}/jogos?data=${encodeURIComponent(dataConvertida)}&Token=${TOKEN}`
      : `${BASE}/jogos?Token=${TOKEN}`
    const { data } = await axios.get(url, { timeout: 20000 })

    if (!data.ok) {
      await ctx.react('❌')
      return ctx.reply([H('📅', 'TABELA DE JOGOS'), SEP, I('❌ Não foi possível obter os jogos.'), FTR].join('\n'))
    }
    if (!data.jogos?.length) {
      await ctx.react('⚠️')
      return ctx.reply([H('📅', 'TABELA DE JOGOS'), SEP, I('⚠️ Nenhum jogo encontrado.'), FTR].join('\n'))
    }

    // Agrupar por fase
    const porFase = {}
    for (const j of data.jogos) {
      const fase = j.fase || j.rodada || 'Fase de Grupos'
      if (!porFase[fase]) porFase[fase] = []
      porFase[fase].push(j)
    }

    let msg = H('📅', `TABELA DE JOGOS — ${data.competicao || 'Copa do Mundo'}`) + '\n'
    if (dataParam) msg += I(`📆 Data: *${dataParam}*`) + '\n'
    msg += I(`⚽ Total: *${data.jogos.length}* partidas`) + '\n'
    msg += SEP + '\n'

    for (const [fase, jogos] of Object.entries(porFase)) {
      msg += `${linha()}\n`
      msg += I(`🎯 *${fase}*`) + '\n'
      for (const j of jogos) {
        const flag_c = bandeira(j.casa)
        const flag_v = bandeira(j.visitante)
        const nomeCasa = tradSel(j.casa)
        const nomeVis  = tradSel(j.visitante)

        const pl_c = j.casa_placar      ?? '—'
        const pl_v = j.visitante_placar ?? '—'
        const placar = (j.encerrado || j.ao_vivo)
          ? `*${pl_c}* x *${pl_v}*`
          : 'vs'

        const status = statusPartida(j)
        msg += I(`${flag_c} *${nomeCasa}* ${placar} *${nomeVis}* ${flag_v}`) + '\n'
        msg += I(`   ${status}`) + '\n'

        if (j.estadio)  msg += I(`   🏟️ ${j.estadio}${j.cidade ? `, ${j.cidade}` : ''}`) + '\n'
        if (j.data)     msg += I(`   🕐 ${fmtData(j.data)}`) + '\n'
        msg += `${linha()}\n`
      }
      msg += SEP + '\n'
    }
    msg += FTR
    await ctx.reply(msg)
    await ctx.react('✅')
  } catch (e) {
    await ctx.react('❌')
    ctx.reply([H('📅', 'TABELA DE JOGOS'), SEP, I(`❌ Erro: _${e.message}_`), FTR].join('\n'))
  }
}

// ─── execHoje ─────────────────────────────────────────────────────
async function execHoje(ctx) {
  await ctx.react('⏳')
  try {
    const { data } = await axios.get(`${BASE}/ao-vivo?Token=${TOKEN}`, { timeout: 20000 })
    if (!data.ok) {
      await ctx.react('❌')
      return ctx.reply([H('🔴', 'JOGOS DE HOJE'), SEP, I('❌ Não foi possível obter os jogos de hoje.'), FTR].join('\n'))
    }
    if (!data.jogos?.length) {
      await ctx.react('⚠️')
      return ctx.reply([
        H('🔴', 'JOGOS DE HOJE'),
        SEP,
        linha(),
        I('😴 Nenhum jogo hoje.'),
        I('_Fique de olho — a Copa pode ter jogos mais tarde!_'),
        linha(),
        FTR,
      ].join('\n'))
    }

    const total    = data.jogos.length
    const aoVivoN  = data.jogos.filter(j => j.ao_vivo && !j.encerrado).length
    const encerrad = data.jogos.filter(j => j.encerrado).length
    const agendad  = total - aoVivoN - encerrad

    let msg = H('🔴', `JOGOS DE HOJE — ${data.competicao || 'Copa do Mundo'}`) + '\n'
    msg += I(`📆 Total hoje: *${total}* | 🔴 Ao vivo: *${aoVivoN}* | ✅ Encerrados: *${encerrad}* | ⏳ Aguardando: *${agendad}*`) + '\n'
    msg += SEP + '\n'

    for (const j of data.jogos) {
      const flag_c   = bandeira(j.casa)
      const flag_v   = bandeira(j.visitante)
      const nomeCasa = tradSel(j.casa)
      const nomeVis  = tradSel(j.visitante)
      const status   = statusPartida(j)

      msg += `${linha()}\n`
      msg += I(status) + '\n'
      msg += I(`${flag_c} *${nomeCasa}* vs *${nomeVis}* ${flag_v}`) + '\n'

      if (j.ao_vivo || j.encerrado) {
        const pl_c = j.casa_placar      ?? 0
        const pl_v = j.visitante_placar ?? 0
        msg += I(`📊 Placar: *${pl_c} x ${pl_v}*`) + '\n'
      }

      if (j.fase)    msg += I(`🏆 ${j.fase}`) + '\n'
      if (j.estadio) msg += I(`🏟️ ${j.estadio}${j.cidade ? `, ${j.cidade}` : ''}`) + '\n'
      if (j.data)    msg += I(`🕐 ${fmtSoData(j.data)} às ${fmtSoHora(j.data)}`) + '\n'

      // Gols listados se disponíveis
      if (Array.isArray(j.gols) && j.gols.length) {
        msg += I(`⚽ *Gols:*`) + '\n'
        for (const g of j.gols) {
          const quem = g.jogador || g.nome || g.player || '?'
          const min  = g.minuto  || g.tempo || g.minute || '?'
          const time = tradSel(g.time || g.team || '') || ''
          const anu  = g.anulado ? ' _(anulado)_' : ''
          const flag = g.time ? bandeira(g.time) : ''
          msg += I(`   ${flag} ${quem} *${min}'* ${time}${anu}`) + '\n'
        }
      }

      msg += `${linha()}\n`
    }
    msg += SEP + '\n' + FTR
    await ctx.reply(msg)
    await ctx.react('✅')
  } catch (e) {
    await ctx.react('❌')
    ctx.reply([H('🔴', 'JOGOS DE HOJE'), SEP, I(`❌ Erro: _${e.message}_`), FTR].join('\n'))
  }
}

// ─── execChaveamento ──────────────────────────────────────────────
async function execChaveamento(ctx) {
  await ctx.react('⏳')
  try {
    const { data } = await axios.get(`${BASE}/chaveamento?Token=${TOKEN}`, { timeout: 20000 })
    if (!data.ok) {
      await ctx.react('❌')
      return ctx.reply([H('🏆', 'CHAVEAMENTO'), SEP, I('❌ Não foi possível obter o chaveamento.'), FTR].join('\n'))
    }

    let msg = H('🏆', `CHAVEAMENTO — ${data.competicao || 'Copa do Mundo'}`) + '\n'
    if (data.temporada) msg += I(`📅 Temporada: *${data.temporada}*`) + '\n'
    msg += SEP + '\n'

    for (const fase of (data.fases || [])) {
      msg += `${linha()}\n`
      msg += I(`🎯 *${fase.fase}*`) + '\n'

      for (const j of (fase.jogos || [])) {
        const flag_c   = bandeira(j.casa)
        const flag_v   = bandeira(j.visitante)
        const nomeCasa = tradSel(j.casa || j.time_casa)
        const nomeVis  = tradSel(j.visitante || j.time_visitante)
        const pl_c     = j.casa_placar      ?? '—'
        const pl_v     = j.visitante_placar ?? '—'
        const status   = statusPartida(j)

        msg += I(`${flag_c} *${nomeCasa}* *${pl_c}* x *${pl_v}* *${nomeVis}* ${flag_v}`) + '\n'
        if (status !== '⏳ Agendado') msg += I(`   ${status}`) + '\n'
        if (j.estadio) msg += I(`   🏟️ ${j.estadio}`) + '\n'
        if (j.data)    msg += I(`   📅 ${fmtData(j.data)}`) + '\n'

        // Prorrogação / pênaltis
        if (j.prorrogacao || j.extra_time) msg += I(`   ⏱️ _Prorrogação_`) + '\n'
        if (j.penaltis != null || j.penalties != null) {
          const pc = j.penaltis_casa    ?? j.penalties_home ?? '?'
          const pv = j.penaltis_visit   ?? j.penalties_away ?? '?'
          msg += I(`   🥅 Pênaltis: *${pc} x ${pv}*`) + '\n'
        }

        // Classificado
        if (j.classificado || j.avancou) {
          msg += I(`   ✅ Classificado: *${tradSel(j.classificado || j.avancou)}*`) + '\n'
        }
      }
      msg += SEP + '\n'
    }
    msg += FTR
    await ctx.reply(msg)
    await ctx.react('✅')
  } catch (e) {
    await ctx.react('❌')
    ctx.reply([H('🏆', 'CHAVEAMENTO'), SEP, I(`❌ Erro: _${e.message}_`), FTR].join('\n'))
  }
}

// ─── execJogo — Detalhes completos de uma partida ─────────────────
async function execJogo(ctx, selecao) {
  await ctx.react('⏳')
  try {
    const { data } = await axios.get(
      `${BASE}/jogo?selecao=${encodeURIComponent(selecao)}&Token=${TOKEN}`,
      { timeout: 20000 }
    )
    if (!data.ok) {
      await ctx.react('❌')
      return ctx.reply([H('⚽', 'DETALHES DA PARTIDA'), SEP, I('❌ Nenhuma partida encontrada para essa seleção.'), FTR].join('\n'))
    }

    await _exibirDetalhesPartida(ctx, data)
    await ctx.react('✅')
  } catch (e) {
    await ctx.react('❌')
    ctx.reply([H('⚽', 'DETALHES DA PARTIDA'), SEP, I(`❌ Erro: _${e.message}_`), FTR].join('\n'))
  }
}

// ─── _exibirDetalhesPartida — núcleo compartilhado ────────────────
async function _exibirDetalhesPartida(ctx, data) {
  const p        = data.partida
  const flag_c   = bandeira(p.casa)
  const flag_v   = bandeira(p.visitante)
  const nomeCasa = tradSel(p.casa)
  const nomeVis  = tradSel(p.visitante)
  const pl_c     = p.casa_placar      ?? '—'
  const pl_v     = p.visitante_placar ?? '—'
  const status   = statusPartida(p)

  let msg = H('⚽', 'DETALHES DA PARTIDA') + '\n'
  msg += SEP + '\n'
  msg += `${linha()}\n`

  // Cabeçalho
  if (p.id)      msg += I(`🆔 ID: ${p.id}`) + '\n'
  if (p.fase)    msg += I(`🏆 Fase: *${p.fase}*`) + '\n'
  if (p.grupo)   msg += I(`📂 Grupo: *${p.grupo}*`) + '\n'
  if (p.rodada)  msg += I(`🔄 Rodada: *${p.rodada}*`) + '\n'
  msg += `${linha()}\n`

  // Data e local
  if (p.data)    msg += I(`📅 *${fmtSoData(p.data)}*`) + '\n'
  if (p.data)    msg += I(`🕐 Horário: *${fmtSoHora(p.data)}*`) + '\n'
  if (p.estadio) msg += I(`🏟️ ${p.estadio}`) + '\n'
  if (p.cidade)  msg += I(`📍 ${p.cidade}${p.pais ? `, ${p.pais}` : ''}`) + '\n'
  if (p.publico || p.attendance) msg += I(`👥 Público: *${(p.publico || p.attendance).toLocaleString('pt-BR')}*`) + '\n'
  if (p.arbitro || p.referee)    msg += I(`🟡 Árbitro: *${p.arbitro || p.referee}*`) + '\n'
  msg += `${linha()}\n`

  // Placar
  msg += I(`${flag_c} *${nomeCasa}*  *${pl_c}* — *${pl_v}*  *${nomeVis}* ${flag_v}`) + '\n'
  msg += I(status) + '\n'

  if (p.prorrogacao || p.extra_time) msg += I(`⏱️ _Jogo foi para prorrogação_`) + '\n'
  if (p.penaltis != null || p.penalties != null) {
    const pc = p.penaltis_casa   ?? p.penalties_home ?? '?'
    const pv = p.penaltis_visit  ?? p.penalties_away ?? '?'
    msg += I(`🥅 Pênaltis: *${pc} x ${pv}*`) + '\n'
  }

  msg += `${linha()}\n`

  // Gols
  const gols = data.gols || p.gols || []
  if (gols.length) {
    msg += I(`⚽ *GOLS (${gols.length})*`) + '\n'
    for (const g of gols) {
      const jogador = g.jogador || g.nome || g.player || '?'
      const min     = g.minuto  || g.tempo || g.minute || '?'
      const time    = tradSel(g.time || g.team || '') || ''
      const flag    = g.time ? bandeira(g.time) : ''
      const anu     = (g.anulado || g.annulled) ? ' _(ANULADO ❌)_' : ''
      const tipo    = g.tipo || g.type || ''
      const detalhe = tipo ? ` _(${tipo === 'pen' || tipo === 'penalty' ? 'Pênalti' : tipo === 'og' || tipo === 'own_goal' ? 'Gol Contra' : tipo})_` : ''
      msg += I(`   ${flag} *${min}'* ${jogador}${detalhe}${anu}`) + '\n'
    }
    msg += `${linha()}\n`
  }

  // Cartões
  const cartoes = data.cartoes || p.cartoes || data.cards || []
  if (cartoes.length) {
    msg += I(`🟨 *CARTÕES (${cartoes.length})*`) + '\n'
    for (const c of cartoes) {
      const jogador = c.jogador || c.nome || c.player || '?'
      const min     = c.minuto  || c.tempo || c.minute || '?'
      const time    = tradSel(c.time || c.team || '') || ''
      const flag    = c.time ? bandeira(c.time) : ''
      msg += I(`   ${flag} *${min}'* ${jogador} — ${tipoCartao(c.tipo || c.type)}`) + '\n'
    }
    msg += `${linha()}\n`
  }

  // Substituições
  const subs = data.substituicoes || p.substituicoes || data.substitutions || []
  if (subs.length) {
    msg += I(`🔄 *SUBSTITUIÇÕES (${subs.length})*`) + '\n'
    for (const s of subs) {
      const entra = s.entra    || s.jogador_entra || s.player_in  || '?'
      const sai   = s.sai      || s.jogador_sai   || s.player_out || '?'
      const min   = s.minuto   || s.tempo         || s.minute     || '?'
      const time  = tradSel(s.time || s.team || '') || ''
      const flag  = s.time ? bandeira(s.time) : ''
      msg += I(`   ${flag} *${min}'* ↑${entra} ↓${sai}`) + '\n'
    }
    msg += `${linha()}\n`
  }

  // Estatísticas
  const stats = data.estatisticas || p.estatisticas || data.statistics || data.stats
  if (stats) {
    msg += I(`📈 *ESTATÍSTICAS*`) + '\n'
    const statMap = [
      ['posse', 'posse_casa', 'posse_visit', '🟡 Posse de bola', '%'],
      ['chutes', 'chutes_casa', 'chutes_visit', '🎯 Chutes', ''],
      ['chutes_gol', 'chutes_gol_casa', 'chutes_gol_visit', '✅ No gol', ''],
      ['escanteios', 'escanteios_casa', 'escanteios_visit', '🚩 Escanteios', ''],
      ['faltas', 'faltas_casa', 'faltas_visit', '🦵 Faltas', ''],
      ['impedimentos', 'impedimentos_casa', 'impedimentos_visit', '🚫 Impedimentos', ''],
      ['defesas', 'defesas_casa', 'defesas_visit', '🧤 Defesas', ''],
      ['passes', 'passes_casa', 'passes_visit', '📤 Passes', ''],
      ['passes_certos', 'passes_certos_casa', 'passes_certos_visit', '✅ Passes certos', ''],
    ]
    for (const [, chC, chV, label, suf] of statMap) {
      const vc = stats[chC] ?? stats[chC.replace('_casa','').replace('_visit','')+'.casa'] ?? null
      const vv = stats[chV] ?? null
      if (vc != null && vv != null) {
        msg += I(`   ${label}: *${vc}${suf}* × *${vv}${suf}*`) + '\n'
      }
    }
    msg += `${linha()}\n`
  }

  msg += FTR
  await ctx.reply(msg)
}

// ─── execProximo ──────────────────────────────────────────────────
async function execProximo(ctx, selecao) {
  await ctx.react('⏳')
  try {
    const { data } = await axios.get(
      `${BASE}/proximo-jogo?selecao=${encodeURIComponent(selecao)}&Token=${TOKEN}`,
      { timeout: 20000 }
    )
    if (!data.ok) {
      await ctx.react('❌')
      return ctx.reply([H('⏭️', 'PRÓXIMO JOGO'), SEP, I('❌ Nenhum jogo encontrado para essa seleção.'), FTR].join('\n'))
    }

    const j        = data.proximo_jogo
    const flag_c   = bandeira(j.casa)
    const flag_v   = bandeira(j.visitante)
    const nomeCasa = tradSel(j.casa)
    const nomeVis  = tradSel(j.visitante)
    const selNome  = tradSel(selecao)

    // Calcular tempo até o jogo
    let tempoAte = ''
    if (j.data) {
      const agora = new Date()
      const jogo  = new Date(j.data)
      const diff  = jogo - agora
      if (diff > 0) {
        const dias  = Math.floor(diff / 86400000)
        const horas = Math.floor((diff % 86400000) / 3600000)
        const mins  = Math.floor((diff % 3600000) / 60000)
        if (dias > 0)       tempoAte = `${dias}d ${horas}h`
        else if (horas > 0) tempoAte = `${horas}h ${mins}min`
        else                tempoAte = `${mins} minutos`
      }
    }

    let msg = H('⏭️', `PRÓXIMO JOGO — ${selNome}`) + '\n'
    msg += SEP + '\n'
    msg += `${linha()}\n`
    msg += I(`${flag_c} *${nomeCasa}*  ×  *${nomeVis}* ${flag_v}`) + '\n'
    msg += `${linha()}\n`
    if (j.fase)    msg += I(`🏆 Fase: *${j.fase}*`) + '\n'
    if (j.grupo)   msg += I(`📂 Grupo: *${j.grupo}*`) + '\n'
    if (j.data)    msg += I(`📅 *${fmtSoData(j.data)}*`) + '\n'
    if (j.data)    msg += I(`🕐 Horário: *${fmtSoHora(j.data)}* (Brasília)`) + '\n'
    if (tempoAte)  msg += I(`⏳ Começa em: *${tempoAte}*`) + '\n'
    if (j.estadio) msg += I(`🏟️ ${j.estadio}${j.cidade ? `, ${j.cidade}` : ''}`) + '\n'
    if (j.pais)    msg += I(`🌍 País-sede: *${j.pais}*`) + '\n'
    msg += `${linha()}\n`
    msg += I(`🔴 Ao vivo: ${j.ao_vivo ? '*Sim*' : 'Não'}`) + '\n'
    msg += I(`🏁 Encerrado: ${j.encerrado ? '*Sim*' : 'Não'}`) + '\n'
    msg += `${linha()}\n` + FTR
    await ctx.reply(msg)
    await ctx.react('✅')
  } catch (e) {
    await ctx.react('❌')
    ctx.reply([H('⏭️', 'PRÓXIMO JOGO'), SEP, I(`❌ Erro: _${e.message}_`), FTR].join('\n'))
  }
}

// ─── execArtilharia ───────────────────────────────────────────────
async function execArtilharia(ctx) {
  await ctx.react('⏳')
  try {
    const { data } = await axios.get(`${BASE}/artilharia?Token=${TOKEN}`, { timeout: 20000 })
    if (!data.ok) {
      await ctx.react('❌')
      return ctx.reply([H('🥇', 'ARTILHARIA'), SEP, I('❌ Não foi possível obter a artilharia.'), FTR].join('\n'))
    }
    if (!Array.isArray(data.artilharia) || !data.artilharia.length) {
      await ctx.react('⚠️')
      return ctx.reply([H('🥇', 'ARTILHARIA'), SEP, I('⚠️ Nenhum artilheiro encontrado.'), FTR].join('\n'))
    }

    let msg = H('🥇', `ARTILHARIA — ${data.competicao || 'Copa do Mundo'}`) + '\n'
    if (data.temporada) msg += I(`📅 Temporada: *${data.temporada}*`) + '\n'
    msg += SEP + '\n'
    msg += `${linha()}\n`

    data.artilharia.forEach((j, i) => {
      const medalha = i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}°`
      const flag    = bandeira(j.selecao || j.time)
      const nome    = tradSel(j.selecao || j.time)
      const assist  = j.assistencias != null ? ` | 🎯 *${j.assistencias}* assistências` : ''
      const jogos   = j.jogos        != null ? ` | 🏃 *${j.jogos}* jogos` : ''

      msg += I(`${medalha} *${j.jogador || j.nome}*`) + '\n'
      msg += I(`   ${flag} ${nome} | ⚽ *${j.gols}* gols${assist}${jogos}`) + '\n'
    })

    msg += `${linha()}\n` + FTR
    await ctx.reply(msg)
    await ctx.react('✅')
  } catch (e) {
    await ctx.react('❌')
    ctx.reply([H('🥇', 'ARTILHARIA'), SEP, I(`❌ Erro: _${e.message}_`), FTR].join('\n'))
  }
}

// ─── execPartida ──────────────────────────────────────────────────
async function execPartida(ctx, termo) {
  await ctx.react('⏳')
  try {
    const isId = /^\d+$/.test(termo)
    const url  = isId
      ? `${BASE}/jogo?id=${encodeURIComponent(termo)}&Token=${TOKEN}`
      : `${BASE}/jogo?selecao=${encodeURIComponent(termo)}&Token=${TOKEN}`
    const { data } = await axios.get(url, { timeout: 20000 })
    if (!data.ok) {
      await ctx.react('❌')
      return ctx.reply([H('📋', 'DETALHES DA PARTIDA'), SEP, I('❌ Partida não encontrada.'), FTR].join('\n'))
    }

    await _exibirDetalhesPartida(ctx, data)
    await ctx.react('✅')
  } catch (e) {
    await ctx.react('❌')
    ctx.reply([H('📋', 'DETALHES DA PARTIDA'), SEP, I(`❌ Erro: _${e.message}_`), FTR].join('\n'))
  }
}

// ─── execEscalacao ────────────────────────────────────────────────
async function execEscalacao(ctx, termo) {
  await ctx.react('⏳')
  try {
    const isId = /^\d+$/.test(termo)
    const url  = isId
      ? `${BASE}/escalacao?id=${encodeURIComponent(termo)}&Token=${TOKEN}`
      : `${BASE}/escalacao?selecao=${encodeURIComponent(termo)}&Token=${TOKEN}`
    const { data } = await axios.get(url, { timeout: 20000 })
    if (!data.ok) {
      await ctx.react('❌')
      return ctx.reply([H('📝', 'ESCALAÇÃO'), SEP, I('❌ Escalação indisponível.'), FTR].join('\n'))
    }
    if (!Array.isArray(data.escalacoes) || !data.escalacoes.length) {
      await ctx.react('⚠️')
      return ctx.reply([H('📝', 'ESCALAÇÃO'), SEP, I('⚠️ Nenhuma escalação encontrada.'), FTR].join('\n'))
    }

    for (const time of data.escalacoes) {
      const flag = bandeira(time.time)
      let msg = H('📝', `ESCALAÇÃO — ${flag} ${tradSel(time.time)}`) + '\n'
      msg += I(`🧩 Formação: *${time.formacao || 'Não definida'}*`) + '\n'
      msg += SEP + '\n'

      // Titulares
      msg += `${linha()}\n`
      msg += I(`👥 *TITULARES*`) + '\n'
      if (time.titulares?.length) {
        for (const j of time.titulares) {
          const pos  = tradPos(j.posicao || j.position || '')
          const num  = j.numero || j.number || ''
          const cap  = j.capitao || j.captain ? ' 🅲' : ''
          msg += I(`   ${num ? `*${num}*` : '•'} ${j.nome || j.name}${cap}${pos ? ` _(${pos})_` : ''}`) + '\n'
        }
      } else {
        msg += I('   Não disponível') + '\n'
      }

      // Reservas
      msg += `${linha()}\n`
      msg += I(`🪑 *RESERVAS / BANCO*`) + '\n'
      if (time.reservas?.length) {
        for (const j of time.reservas) {
          const pos = tradPos(j.posicao || j.position || '')
          const num = j.numero || j.number || ''
          msg += I(`   ${num ? `*${num}*` : '•'} ${j.nome || j.name}${pos ? ` _(${pos})_` : ''}`) + '\n'
        }
      } else {
        msg += I('   Não disponível') + '\n'
      }

      msg += `${linha()}\n` + FTR
      await ctx.reply(msg)
    }
    await ctx.react('✅')
  } catch (e) {
    await ctx.react('❌')
    ctx.reply([H('📝', 'ESCALAÇÃO'), SEP, I(`❌ Erro: _${e.message}_`), FTR].join('\n'))
  }
}

// ─── execElenco ───────────────────────────────────────────────────
async function execElenco(ctx, selecao) {
  await ctx.react('⏳')
  try {
    const { data } = await axios.get(
      `${BASE}/elenco?selecao=${encodeURIComponent(selecao)}&Token=${TOKEN}`,
      { timeout: 20000 }
    )
    if (!data.ok) {
      await ctx.react('❌')
      return ctx.reply([H('👥', 'ELENCO'), SEP, I('❌ Não foi possível obter o elenco.'), FTR].join('\n'))
    }
    if (!Array.isArray(data.elenco) || !data.elenco.length) {
      await ctx.react('⚠️')
      return ctx.reply([H('👥', 'ELENCO'), SEP, I('⚠️ Nenhum jogador encontrado.'), FTR].join('\n'))
    }

    const flag = bandeira(data.selecao || selecao)
    let msg = H('👥', `ELENCO — ${flag} ${tradSel(data.selecao || selecao)}`) + '\n'
    msg += I(`👥 Total convocados: *${data.total || data.elenco.length}*`) + '\n'
    msg += SEP + '\n'

    // Agrupar por posição
    const grupos = { 'Goleiro': [], 'Defensor': [], 'Meio-campo': [], 'Atacante': [], 'Outros': [] }
    for (const j of data.elenco) {
      const pos = tradPos(j.posicao || j.position || '')
      const cat = grupos[pos] ? pos : 'Outros'
      grupos[cat].push(j)
    }

    for (const [cat, jogadores] of Object.entries(grupos)) {
      if (!jogadores.length) continue
      const emoji = cat === 'Goleiro' ? '🧤' : cat === 'Defensor' ? '🛡️' : cat === 'Meio-campo' ? '⚙️' : cat === 'Atacante' ? '⚡' : '👤'
      msg += `${linha()}\n`
      msg += I(`${emoji} *${cat.toUpperCase()}S (${jogadores.length})*`) + '\n'
      for (const j of jogadores) {
        const num   = j.numero || j.number || '-'
        const clube = j.clube  || j.club   || ''
        msg += I(`   *${num}* ${j.nome || j.name}${clube ? ` — _${clube}_` : ''}`) + '\n'
      }
    }

    msg += `${linha()}\n` + FTR
    await ctx.reply(msg)
    await ctx.react('✅')
  } catch (e) {
    await ctx.react('❌')
    ctx.reply([H('👥', 'ELENCO'), SEP, I(`❌ Erro: _${e.message}_`), FTR].join('\n'))
  }
}

// ─── execSelecao ──────────────────────────────────────────────────
async function execSelecao(ctx, selecao) {
  await ctx.react('⏳')
  try {
    const { data } = await axios.get(
      `${BASE}/selecao?selecao=${encodeURIComponent(selecao)}&Token=${TOKEN}`,
      { timeout: 20000 }
    )
    if (!data.ok) {
      await ctx.react('❌')
      return ctx.reply([H('🌎', 'SELEÇÃO'), SEP, I('❌ Seleção não encontrada.'), FTR].join('\n'))
    }

    const flag = bandeira(data.selecao || selecao)
    let msg = H('🌎', `${flag} ${tradSel(data.selecao || selecao)}`) + '\n'
    if (data.temporada)   msg += I(`📅 Temporada: *${data.temporada}*`) + '\n'
    if (data.total_jogos) msg += I(`⚽ Total de jogos: *${data.total_jogos}*`) + '\n'

    // Stats gerais se disponíveis
    if (data.vitorias != null || data.empates != null || data.derrotas != null) {
      const v  = data.vitorias  ?? '?'
      const e  = data.empates   ?? '?'
      const d  = data.derrotas  ?? '?'
      const gp = data.gols_pro  ?? '?'
      const gc = data.gols_contra ?? '?'
      msg += I(`📊 V:*${v}* E:*${e}* D:*${d}* | GP:*${gp}* GC:*${gc}*`) + '\n'
    }

    msg += SEP + '\n'

    // Jogos já disputados (histórico)
    if (Array.isArray(data.jogos) && data.jogos.length) {
      msg += `${linha()}\n`
      msg += I(`📋 *Jogos Disputados*`) + '\n'
      for (const j of data.jogos.slice(0, 5)) {
        const flag_c   = bandeira(j.casa)
        const flag_v   = bandeira(j.visitante)
        const nomeCasa = tradSel(j.casa)
        const nomeVis  = tradSel(j.visitante)
        const pl_c     = j.casa_placar      ?? '—'
        const pl_v     = j.visitante_placar ?? '—'
        msg += I(`${flag_c} *${nomeCasa}* *${pl_c}* x *${pl_v}* *${nomeVis}* ${flag_v}`) + '\n'
        if (j.fase) msg += I(`   🏆 ${j.fase}`) + '\n'
        if (j.data) msg += I(`   📅 ${fmtData(j.data)}`) + '\n'
      }
      msg += `${linha()}\n`
    }

    // Próximos jogos
    if (Array.isArray(data.proximos) && data.proximos.length) {
      msg += I(`⏭️ *Próximos Jogos*`) + '\n'
      for (const j of data.proximos) {
        const flag_c   = bandeira(j.casa)
        const flag_v   = bandeira(j.visitante)
        const nomeCasa = tradSel(j.casa)
        const nomeVis  = tradSel(j.visitante)
        msg += I(`${flag_c} *${nomeCasa}* × *${nomeVis}* ${flag_v}`) + '\n'
        if (j.fase)    msg += I(`   🏆 ${j.fase}`) + '\n'
        if (j.estadio) msg += I(`   🏟️ ${j.estadio}${j.cidade ? `, ${j.cidade}` : ''}`) + '\n'
        if (j.data)    msg += I(`   📅 ${fmtData(j.data)}`) + '\n'
        msg += `${linha()}\n`
      }
    } else {
      msg += `${linha()}\n`
      msg += I('⚠️ Nenhum próximo jogo encontrado.') + '\n'
      msg += `${linha()}\n`
    }

    msg += FTR
    await ctx.reply(msg)
    await ctx.react('✅')
  } catch (e) {
    await ctx.react('❌')
    ctx.reply([H('🌎', 'SELEÇÃO'), SEP, I(`❌ Erro: _${e.message}_`), FTR].join('\n'))
  }
}

// ─── execSelecoes ─────────────────────────────────────────────────
async function execSelecoes(ctx) {
  await ctx.react('⏳')
  try {
    const { data } = await axios.get(`${BASE}/selecoes?Token=${TOKEN}`, { timeout: 20000 })
    if (!data.ok) {
      await ctx.react('❌')
      return ctx.reply([H('🚩', 'SELEÇÕES'), SEP, I('❌ Não foi possível obter as seleções.'), FTR].join('\n'))
    }
    if (!Array.isArray(data.selecoes) || !data.selecoes.length) {
      await ctx.react('⚠️')
      return ctx.reply([H('🚩', 'SELEÇÕES'), SEP, I('⚠️ Nenhuma seleção encontrada.'), FTR].join('\n'))
    }

    let msg = H('🚩', `SELEÇÕES DA COPA`) + '\n'
    msg += I(`🌎 Total participantes: *${data.total || data.selecoes.length}*`) + '\n'
    msg += SEP + '\n'
    msg += `${linha()}\n`

    // Agrupar por grupo/confederação se disponível
    const porGrupo = {}
    for (const s of data.selecoes) {
      const grp = s.grupo || s.confederacao || s.group || 'Participantes'
      if (!porGrupo[grp]) porGrupo[grp] = []
      porGrupo[grp].push(s)
    }

    if (Object.keys(porGrupo).length === 1) {
      // Sem agrupamento útil — listar simples
      for (const s of data.selecoes) {
        const flag  = bandeira(s.nome || s.name)
        const nome  = tradSel(s.nome || s.name)
        const sigla = s.sigla ? ` (${s.sigla})` : ''
        msg += I(`${flag} *${nome}*${sigla}`) + '\n'
      }
    } else {
      for (const [grp, sels] of Object.entries(porGrupo)) {
        msg += I(`🏷️ *${grp}*`) + '\n'
        for (const s of sels) {
          const flag  = bandeira(s.nome || s.name)
          const nome  = tradSel(s.nome || s.name)
          const sigla = s.sigla ? ` (${s.sigla})` : ''
          msg += I(`   ${flag} *${nome}*${sigla}`) + '\n'
        }
        msg += `${linha()}\n`
      }
    }

    msg += FTR
    await ctx.reply(msg)
    await ctx.react('✅')
  } catch (e) {
    await ctx.react('❌')
    ctx.reply([H('🚩', 'SELEÇÕES'), SEP, I(`❌ Erro: _${e.message}_`), FTR].join('\n'))
  }
}

// ─── execInfo ─────────────────────────────────────────────────────
async function execInfo(ctx) {
  await ctx.react('⏳')
  try {
    const { data } = await axios.get(`${BASE}/info?Token=${TOKEN}`, { timeout: 20000 })
    if (!data.ok) {
      await ctx.react('❌')
      return ctx.reply([H('ℹ️', 'INFO DA COPA'), SEP, I('❌ Não foi possível obter as informações.'), FTR].join('\n'))
    }

    let msg = H('ℹ️', `${data.competicao || 'Copa do Mundo'}`) + '\n'
    msg += SEP + '\n'
    msg += `${linha()}\n`
    if (data.temporada)       msg += I(`📅 Temporada: *${data.temporada}*`) + '\n'
    if (data.pais_sede)       msg += I(`🌍 País-sede: *${data.pais_sede}*`) + '\n'
    if (data.total_selecoes)  msg += I(`🚩 Seleções: *${data.total_selecoes}*`) + '\n'
    if (data.total_jogos)     msg += I(`⚽ Total de jogos: *${data.total_jogos}*`) + '\n'
    if (data.gols_totais)     msg += I(`🥅 Gols marcados: *${data.gols_totais}*`) + '\n'
    if (data.media_gols)      msg += I(`📊 Média de gols: *${data.media_gols}* por jogo`) + '\n'
    if (data.publico_total)   msg += I(`👥 Público total: *${Number(data.publico_total).toLocaleString('pt-BR')}*`) + '\n'
    if (data.inicio)          msg += I(`🚀 Início: *${fmtData(data.inicio)}*`) + '\n'
    if (data.fim)             msg += I(`🏁 Final: *${fmtData(data.fim)}*`) + '\n'
    if (data.campeao)         msg += I(`🏆 Campeão: *${tradSel(data.campeao)}* ${bandeira(data.campeao)}`) + '\n'
    if (data.vice)            msg += I(`🥈 Vice: *${tradSel(data.vice)}* ${bandeira(data.vice)}`) + '\n'
    if (data.terceiro)        msg += I(`🥉 3º Lugar: *${tradSel(data.terceiro)}* ${bandeira(data.terceiro)}`) + '\n'

    if (Array.isArray(data.fases) && data.fases.length) {
      msg += `${linha()}\n`
      msg += I(`📋 *Fases da Competição*`) + '\n'
      data.fases.forEach(f => { msg += I(`   • ${f}`) + '\n' })
    }

    if (Array.isArray(data.estadios) && data.estadios.length) {
      msg += `${linha()}\n`
      msg += I(`🏟️ *Estádios (${data.estadios.length})*`) + '\n'
      data.estadios.slice(0, 8).forEach(e => {
        const cap = e.capacidade ? ` — ${Number(e.capacidade).toLocaleString('pt-BR')} lugares` : ''
        msg += I(`   • *${e.nome || e}*${cap}${e.cidade ? `, ${e.cidade}` : ''}`) + '\n'
      })
      if (data.estadios.length > 8) msg += I(`   _...e mais ${data.estadios.length - 8} estádios_`) + '\n'
    }

    msg += `${linha()}\n` + FTR
    await ctx.reply(msg)
    await ctx.react('✅')
  } catch (e) {
    await ctx.react('❌')
    ctx.reply([H('ℹ️', 'INFO DA COPA'), SEP, I(`❌ Erro: _${e.message}_`), FTR].join('\n'))
  }
}

// ─── Manual de uso ────────────────────────────────────────────────
function exibirManual(ctx, opcao) {
  const p   = ctx.prefixo
  const uso = opcao.uso.replace(/{p}/g, p)
  const ex  = opcao.ex.replace(/{p}/g, p)
  return ctx.reply([
    H(opcao.emoji, opcao.label.toUpperCase()),
    SEP,
    linha(),
    I(`📌 *Como usar:*`),
    I(`\`${uso}\``),
    I(`💡 *Exemplo:*`),
    I(`\`${ex}\``),
    I(`_Digite o comando acima no chat_`),
    linha(),
    FTR,
  ].join('\n'))
}

// ─── Roteador ─────────────────────────────────────────────────────
async function rotear(ctx, sub, resto) {
  switch (sub) {
    case 'grupos':
    case 'classificacao':
    case 'classif':
      return execGrupos(ctx)

    case 'jogos':
    case 'tabela':
      return execJogos(ctx, resto || null)

    case 'hoje':
    case 'aovivo':
    case 'ao-vivo':
      return execHoje(ctx)

    case 'chaveamento':
    case 'mata-mata':
    case 'matamata':
    case 'eliminatorias':
    case 'eliminatórias':
      return execChaveamento(ctx)

    case 'jogo': {
      if (!resto) return exibirManual(ctx, OPCOES.find(o => o.id === 'jogo'))
      return execJogo(ctx, resto)
    }

    case 'proximo':
    case 'próximo':
    case 'proximojogo': {
      if (!resto) return exibirManual(ctx, OPCOES.find(o => o.id === 'proximo'))
      return execProximo(ctx, resto)
    }

    case 'artilharia':
    case 'goleadores':
    case 'artilheiros':
      return execArtilharia(ctx)

    case 'partida':
    case 'detalhes': {
      if (!resto) return exibirManual(ctx, OPCOES.find(o => o.id === 'partida'))
      return execPartida(ctx, resto)
    }

    case 'escalacao':
    case 'escalação':
    case 'escalacoes':
    case 'escalações': {
      if (!resto) return exibirManual(ctx, OPCOES.find(o => o.id === 'escalacao'))
      return execEscalacao(ctx, resto)
    }

    case 'elenco':
    case 'convocados': {
      if (!resto) return exibirManual(ctx, OPCOES.find(o => o.id === 'elenco'))
      return execElenco(ctx, resto)
    }

    case 'selecao':
    case 'seleção':
    case 'selecaojogos': {
      if (!resto) return exibirManual(ctx, OPCOES.find(o => o.id === 'selecao'))
      return execSelecao(ctx, resto)
    }

    case 'selecoes':
    case 'seleções':
    case 'timescopa':
      return execSelecoes(ctx)

    case 'info':
    case 'copainfo':
    case 'infocopa':
      return execInfo(ctx)

    default:
      return null
  }
}

// ─── Interceptar respostas de lista interativa ────────────────────
function interceptarEscolha(ctx) {
  const texto = (ctx.texto || ctx.body || '').trim()

  if (texto.startsWith('__copa_exec_')) {
    const id = texto.slice('__copa_exec_'.length)
    const op = OPCOES.find(o => o.id === id)
    if (!op) return false
    rotear(ctx, id, '').catch(() => {})
    return true
  }

  if (texto.startsWith('__copa_manual_')) {
    const id     = texto.slice('__copa_manual_'.length)
    const idLimpo = id.replace(/^copa_/, '')
    const op     = OPCOES.find(o => o.id === idLimpo)
    if (!op) return false
    exibirManual(ctx, op).catch(() => {})
    return true
  }

  return false
}

// ─── Módulo exportado ─────────────────────────────────────────────
export default {
  nome:    'copa',
  aliases: ['mundial', 'worldcup'],
  desc:    'Menu interativo da Copa do Mundo ⚽',
  categoria: 'geral',
  interceptarEscolha,

  async executar(ctx) {
    const sub  = (ctx.args[0] || '').toLowerCase().trim()
    const resto = ctx.args.slice(1).join(' ').trim()

    if (sub) {
      const resultado = await rotear(ctx, sub, resto)
      if (resultado !== null) return
    }

    const p = ctx.prefixo

    if (!modoTexto(ctx)) {
      const sections = [{
        title: '⚽ Copa do Mundo',
        rows: OPCOES.map(op => ({
          id:          op.precisaArg ? `__copa_manual_${op.id}` : `__copa_exec_${op.id}`,
          title:       `${op.emoji} ${op.label}`,
          description: op.desc,
        })),
      }]

      await enviarBottomSheet(ctx, {
        body: [
          H('⚽', 'COPA DO MUNDO'),
          I('Selecione uma opção da lista:'),
          SEP,
          I('_Use os botões ou envie o comando diretamente_'),
          I(`Ex: \`${p}copa grupos\` | \`${p}copa jogos 14/07\` | \`${p}copa jogo Brasil\``),
          FTR,
        ].join('\n'),
        footer:    '🩷 Rayssa MD',
        listTitle: '⚽ Escolher opção',
        sections,
      })
      return
    }

    criarSessao(ctx, {
      id:      'copa_menu',
      opcoes:  OPCOES,
      tempoMs: 2 * 60_000,
      callback: async (ctx2, opcao) => {
        if (opcao.precisaArg) await exibirManual(ctx2, opcao)
        else await rotear(ctx2, opcao.id, '')
      },
    })

    await enviarMenuNumerico(ctx, {
      titulo: 'COPA DO MUNDO',
      emoji:  '⚽',
      header: 'Escolha uma opção:',
      opcoes: OPCOES.map(op => ({ label: `${op.emoji} ${op.label}` })),
      tempo:  120,
    })
  },
}
