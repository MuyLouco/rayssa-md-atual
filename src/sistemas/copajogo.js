import axios from "axios";
import { db } from "../banco/db.js";

// ═══════════════════════════════════════════════════════════════════
//   RAYSSA MD — sistemas/copajogo.js
//   Alerta automático de GOL da Copa do Mundo por grupo 🥅
//
//   • Admin ativa por grupo:  !copajogo on
//   • Admin desativa:         !copajogo off
//   • Polling a cada ~30s nas partidas ao vivo
//   • Detecta gol novo pelo placar e manda msg automática
//   • Mostra minuto, marcador, gol contra, pênalti, cartões
// ═══════════════════════════════════════════════════════════════════

import { getGroupConfig, setGroupConfig, delGroupConfig } from '../banco/db.js';

const TOKEN = String(process.env.CLOUDPANEL_TOKEN || '').trim()
const BASE  = 'https://api.cloudpaniel.com.br/api/copa'

const CFG_KEY = 'copajogo_ativo'

// Estado em memória
const _estadoJogos = new Map()   // Map<jogoId, { casaPlacar, visitPlacar, golsConhecidos, minutosConhecidos }>
const _gruposAtivos = new Set()  // Set de JIDs com copajogo ativo
let _getConn = null

// ─── helpers visuais ─────────────────────────────────────────────
function bold(t) { return `*${t}*` }
const H   = (emoji, titulo) => `╭━━━ ${emoji} ${bold(titulo)}`
const SEP = `┣━━━━━━━━━━━━━━`
const I   = (txt) => `├› ${txt}`
const FTR = `╰› 🩷 Rayssa MD`
const L   = () => '│'

// ─── Mapa de seleções → PT-BR ─────────────────────────────────────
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
  'Honduras':      'Honduras',      'Jamaica':      'Jamaica',
  'Peru':          'Peru',          'Chile':        'Chile',
  'Bolivia':       'Bolívia',       'Venezuela':    'Venezuela',
  'Paraguay':      'Paraguai',      'Algeria':      'Argélia',
  'Egypt':         'Egito',         'Ivory Coast':  'Costa do Marfim',
  'DR Congo':      'Rep. Dem. do Congo',
  'Iran':          'Irã',           'Iraq':         'Iraque',
  'New Zealand':   'Nova Zelândia', 'Slovakia':     'Eslováquia',
  'Czech Republic':'Rep. Tcheca',   'Austria':      'Áustria',
  'Hungary':       'Hungria',       'Romania':      'Romênia',
  'Ukraine':       'Ucrânia',       'Sweden':       'Suécia',
  'Norway':        'Noruega',       'Finland':      'Finlândia',
  'Greece':        'Grécia',        'Turkey':       'Turquia',
  'Kosovo':        'Kosovo',        'Albania':      'Albânia',
  'Slovenia':      'Eslovênia',     'North Macedonia': 'Macedônia do Norte',
  'Montenegro':    'Montenegro',    'Bosnia':       'Bósnia',
  'Bulgaria':      'Bulgária',      'Belarus':      'Bielorrússia',
  'Georgia':       'Geórgia',       'Armenia':      'Armênia',
  'Azerbaijan':    'Azerbaijão',    'Kazakhstan':   'Cazaquistão',
  'Uzbekistan':    'Uzbequistão',   'Indonesia':    'Indonésia',
  'Thailand':      'Tailândia',     'Vietnam':      'Vietnã',
  'China':         'China',         'India':        'Índia',
  'Cuba':          'Cuba',          'Haiti':        'Haiti',
  'Trinidad':      'Trinidad e Tobago',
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
  'India':         '🇮🇳', 'Cuba':         '🇨🇺', 'Indonesia':    '🇮🇩',
}
const bandeira = (nome) => BANDEIRAS[nome] || '🏳️'

// ─── Artigo do gol ────────────────────────────────────────────────
const FEMININAS = new Set([
  'Brazil W', 'Argentina W', 'France W', 'Germany W', 'England W',
  'Spain W', 'United States W', 'Netherlands W', 'Sweden W',
  'Norway W', 'Japan W', 'South Korea W', 'Australia W', 'Canada W',
])
const artigo = (nome) => FEMININAS.has(nome) ? 'DA' : 'DO'

// ─── Formatar data/hora PT-BR ─────────────────────────────────────
function fmtData(str) {
  if (!str) return '—'
  const d = new Date(str)
  if (isNaN(d)) return str
  return d.toLocaleString('pt-BR', {
    timeZone: 'America/Sao_Paulo',
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

// ─── Tipo de gol traduzido ────────────────────────────────────────
function tipoGolLabel(tipo) {
  if (!tipo) return null
  const t = (tipo || '').toLowerCase()
  if (t === 'pen' || t === 'penalty')       return '🥅 _Pênalti_'
  if (t === 'og'  || t === 'own_goal')      return '😬 _Gol Contra_'
  if (t === 'free_kick')                    return '🍃 _Falta_'
  if (t === 'header' || t === 'cabeçada')   return '🗣️ _Cabeçada_'
  return null
}

// ─── Tipo de cartão traduzido ─────────────────────────────────────
function tipoCartao(tipo) {
  if (!tipo) return '🃏 Cartão'
  const t = tipo.toLowerCase()
  if (t.includes('yellow') || t.includes('amarelo')) return '🟨 Cartão Amarelo'
  if (t.includes('red')    || t.includes('vermelho')) return '🟥 Cartão Vermelho'
  if (t.includes('second') || t.includes('segundo'))  return '🟨🟥 2° Amarelo (expulso)'
  return `🃏 ${tipo}`
}

// ─── Buscar jogos ao vivo ─────────────────────────────────────────
async function buscarAoVivo() {
  const { data } = await axios.get(`${BASE}/ao-vivo?Token=${TOKEN}`, { timeout: 15000 })
  if (!data.ok) return []
  return data.jogos || []
}

// ─── Buscar detalhes completos de partida ─────────────────────────
async function buscarDetalhesPartida(id) {
  try {
    const { data } = await axios.get(
      `${BASE}/jogo?id=${encodeURIComponent(id)}&Token=${TOKEN}`,
      { timeout: 15000 }
    )
    if (!data.ok) return null
    return data
  } catch {
    return null
  }
}

// ─── Chave de placar para rastrear gols ──────────────────────────
function chaveGol(c, v) { return `${c ?? 0}-${v ?? 0}` }

// ─── Montar mensagem de GOL ───────────────────────────────────────
function montarMsgGol({ partida, golTime, tempoJogo, minutoGol, detalhesGol, detalhesPartida }) {
  const nomeCasa      = tradSel(partida.casa)
  const nomeVisitante = tradSel(partida.visitante)
  const flagCasa      = bandeira(partida.casa)
  const flagVisitante = bandeira(partida.visitante)
  const placarCasa    = partida.casa_placar ?? 0
  const placarVisit   = partida.visitante_placar ?? 0
  const nomeGolTime   = tradSel(golTime)
  const flagGolTime   = bandeira(golTime)
  const artGol        = artigo(golTime)

  const linhas = [
    H('⚽', `GOL ${artGol} ${nomeGolTime.toUpperCase()}! ${flagGolTime}`),
    SEP,
    L(),
    I(`🆚 ${flagCasa} *${nomeCasa}*  *${placarCasa} — ${placarVisit}*  *${nomeVisitante}* ${flagVisitante}`),
    L(),
  ]

  // Dados do gol (se disponíveis na API)
  if (detalhesGol) {
    const jogador = detalhesGol.jogador || detalhesGol.nome || detalhesGol.player
    const min     = detalhesGol.minuto  || detalhesGol.tempo || detalhesGol.minute
    const tipoLbl = tipoGolLabel(detalhesGol.tipo || detalhesGol.type)

    if (jogador) linhas.push(I(`⚽ Marcador: *${jogador}*`))
    if (min)     linhas.push(I(`⏱️ Minuto: *${min}'*`))
    if (tipoLbl) linhas.push(I(tipoLbl))
  } else {
    if (minutoGol) linhas.push(I(`⏱️ Minuto do gol: *${minutoGol}'*`))
  }

  if (tempoJogo && !minutoGol) {
    linhas.push(I(`🕐 Tempo atual: *${tempoJogo}'*`))
  }

  linhas.push(L())

  // Data e local
  if (partida.data)    linhas.push(I(`📅 ${fmtData(partida.data)}`))
  if (partida.estadio) linhas.push(I(`🏟️ ${partida.estadio}${partida.cidade ? `, ${partida.cidade}` : ''}`))
  if (partida.fase)    linhas.push(I(`🏆 ${partida.fase}`))

  linhas.push(L())

  // Placar detalhado com todos os gols registrados
  const todosGols = (detalhesPartida?.gols || partida.gols || [])
  if (todosGols.length) {
    linhas.push(I(`📋 *Gols da partida:*`))
    for (const g of todosGols) {
      const j   = g.jogador || g.nome || g.player || '?'
      const m   = g.minuto  || g.tempo || g.minute || '?'
      const ft  = g.time ? bandeira(g.time) : ''
      const anu = (g.anulado || g.annulled) ? ' _(anulado ❌)_' : ''
      const tl  = tipoGolLabel(g.tipo || g.type)
      linhas.push(I(`   ${ft} *${m}'* ${j}${tl ? ` ${tl}` : ''}${anu}`))
    }
    linhas.push(L())
  }

  // Cartões recentes se disponíveis
  const cartoes = detalhesPartida?.cartoes || []
  const cartRecentes = cartoes.filter(c => {
    const m = parseInt(c.minuto || c.tempo || 0)
    const t = parseInt(tempoJogo || minutoGol || 999)
    return m >= t - 5 && m <= t + 2
  })
  if (cartRecentes.length) {
    linhas.push(I(`🟨 *Ocorrência recente:*`))
    for (const c of cartRecentes) {
      const j  = c.jogador || c.player || '?'
      const m  = c.minuto  || c.tempo  || '?'
      const ft = c.time ? bandeira(c.time) : ''
      linhas.push(I(`   ${ft} *${m}'* ${j} — ${tipoCartao(c.tipo || c.type)}`))
    }
    linhas.push(L())
  }

  linhas.push(I(`🔴 Ao vivo: *Sim*`))
  linhas.push(I(`🏁 Encerrado: ${partida.encerrado ? '*Sim*' : 'Não'}`))
  linhas.push(L())
  linhas.push(FTR)

  return linhas.join('\n')
}

// ─── Mensagem de partida encerrada ───────────────────────────────
function montarMsgEncerrado({ partida, detalhesPartida }) {
  const nomeCasa   = tradSel(partida.casa)
  const nomeVisit  = tradSel(partida.visitante)
  const flagCasa   = bandeira(partida.casa)
  const flagVisit  = bandeira(partida.visitante)
  const pl_c       = partida.casa_placar      ?? 0
  const pl_v       = partida.visitante_placar ?? 0

  // Determinar vencedor
  let resultado
  if (pl_c > pl_v)       resultado = `🏆 Vencedor: *${nomeCasa}* ${flagCasa}`
  else if (pl_v > pl_c)  resultado = `🏆 Vencedor: *${nomeVisit}* ${flagVisit}`
  else                   resultado = `🤝 Empate!`

  const linhas = [
    H('🏁', 'PARTIDA ENCERRADA'),
    SEP,
    L(),
    I(`${flagCasa} *${nomeCasa}*  *${pl_c} — ${pl_v}*  *${nomeVisit}* ${flagVisit}`),
    I(resultado),
    L(),
  ]

  if (partida.estadio) linhas.push(I(`🏟️ ${partida.estadio}${partida.cidade ? `, ${partida.cidade}` : ''}`))
  if (partida.fase)    linhas.push(I(`🏆 ${partida.fase}`))

  // Pênaltis
  if (partida.penaltis != null || partida.penalties != null) {
    const pc = partida.penaltis_casa  ?? partida.penalties_home ?? '?'
    const pv = partida.penaltis_visit ?? partida.penalties_away ?? '?'
    linhas.push(L())
    linhas.push(I(`🥅 Disputa de pênaltis: *${pc} x ${pv}*`))
  }

  // Gols
  const gols = detalhesPartida?.gols || partida.gols || []
  if (gols.length) {
    linhas.push(L())
    linhas.push(I(`⚽ *Gols (${gols.length}):*`))
    for (const g of gols) {
      const j   = g.jogador || g.nome || g.player || '?'
      const m   = g.minuto  || g.tempo || g.minute || '?'
      const ft  = g.time ? bandeira(g.time) : ''
      const anu = (g.anulado || g.annulled) ? ' _(anulado ❌)_' : ''
      const tl  = (() => {
        const t = (g.tipo || g.type || '').toLowerCase()
        if (t === 'pen' || t === 'penalty') return ' 🥅'
        if (t === 'og'  || t === 'own_goal') return ' 😬 (contra)'
        return ''
      })()
      linhas.push(I(`   ${ft} *${m}'* ${j}${tl}${anu}`))
    }
  }

  linhas.push(L())
  linhas.push(I(`✅ *Jogo finalizado*`))
  linhas.push(L())
  linhas.push(FTR)
  return linhas.join('\n')
}

// ─── Tick de polling ──────────────────────────────────────────────
async function tick(conn) {
  if (!conn) return
  if (_gruposAtivos.size === 0) return

  let jogos
  try {
    jogos = await buscarAoVivo()
  } catch {
    return
  }

  for (const jogo of jogos) {
    if (!jogo.ao_vivo && !jogo.encerrado) continue

    const id          = String(jogo.id ?? `${jogo.casa}_${jogo.visitante}`)
    const casaPlacar  = jogo.casa_placar      ?? 0
    const visitPlacar = jogo.visitante_placar ?? 0
    const chaveAtual  = chaveGol(casaPlacar, visitPlacar)

    // Primeira vez vendo o jogo
    if (!_estadoJogos.has(id)) {
      _estadoJogos.set(id, {
        casaPlacar,
        visitPlacar,
        golsConhecidos:       new Set([chaveAtual]),
        encerradoNotificado:  jogo.encerrado,
      })
      continue
    }

    const estado = _estadoJogos.get(id)

    // ── Jogo encerrado ─────────────────────────────────────────
    if (jogo.encerrado && !estado.encerradoNotificado) {
      estado.encerradoNotificado = true

      let det = null
      try { det = await buscarDetalhesPartida(jogo.id) } catch {}

      const msg = montarMsgEncerrado({
        partida:          { ...jogo, casa_placar: casaPlacar, visitante_placar: visitPlacar },
        detalhesPartida:  det,
      })

      for (const jid of _gruposAtivos) {
        try { await conn.sendMessage(jid, { text: msg }) } catch {}
      }
      continue
    }

    // ── Gol detectado ──────────────────────────────────────────
    if (chaveAtual === chaveGol(estado.casaPlacar, estado.visitPlacar)) continue
    if (estado.golsConhecidos.has(chaveAtual)) continue

    estado.golsConhecidos.add(chaveAtual)
    const anteriorCasa  = estado.casaPlacar
    const anteriorVisit = estado.visitPlacar
    estado.casaPlacar   = casaPlacar
    estado.visitPlacar  = visitPlacar

    let golTime = null
    if (casaPlacar  > anteriorCasa)  golTime = jogo.casa
    if (visitPlacar > anteriorVisit) golTime = jogo.visitante

    // Buscar detalhes para enriquecer a mensagem
    let tempoJogo     = null
    let minutoGol     = null
    let detalhesGol   = null
    let detalhesPartida = null
    try {
      const det = await buscarDetalhesPartida(jogo.id)
      if (det) {
        detalhesPartida = det
        tempoJogo       = det.partida?.minuto_atual ?? det.partida?.tempo ?? null
        if (Array.isArray(det.gols) && det.gols.length) {
          const ultimoGol = det.gols[det.gols.length - 1]
          minutoGol       = ultimoGol?.minuto ?? ultimoGol?.tempo ?? ultimoGol?.minute ?? null
          // Verificar se o gol é do time golTime (ou gol contra)
          const golDoTime = det.gols.filter(g => {
            const tipoG = (g.tipo || g.type || '').toLowerCase()
            const ogTime = tipoG === 'og' || tipoG === 'own_goal'
            const timeGol = g.time || g.team
            return ogTime ? timeGol !== golTime : timeGol === golTime
          })
          if (golDoTime.length) {
            detalhesGol = golDoTime[golDoTime.length - 1]
          }
        }
      }
    } catch {}

    const msg = montarMsgGol({
      partida:         { ...jogo, casa_placar: casaPlacar, visitante_placar: visitPlacar },
      golTime,
      tempoJogo:       tempoJogo ? String(tempoJogo)  : null,
      minutoGol:       minutoGol ? String(minutoGol)  : null,
      detalhesGol,
      detalhesPartida,
    })

    for (const jid of _gruposAtivos) {
      try { await conn.sendMessage(jid, { text: msg }) } catch {}
    }
  }

  // Limpar jogos que sumiram da lista ao vivo
  const idsAtivos = new Set(jogos.map(j => String(j.id ?? `${j.casa}_${j.visitante}`)))
  for (const id of _estadoJogos.keys()) {
    if (!idsAtivos.has(id)) _estadoJogos.delete(id)
  }
}

// ─── Inicialização ────────────────────────────────────────────────
let _intervaloId  = null
const POLL_MS = 30_000

function iniciar(getConn, gruposJids = []) {
  _getConn = getConn
  for (const jid of gruposJids) _gruposAtivos.add(jid)
  if (_intervaloId) return

  _intervaloId = setInterval(async () => {
    try {
      const conn = _getConn?.()
      await tick(conn)
    } catch {}
  }, POLL_MS)

  _intervaloId.unref?.()
}

// ─── Ativar/desativar por grupo ───────────────────────────────────
function ativarGrupo(jid)    { setGroupConfig(jid, CFG_KEY, '1'); _gruposAtivos.add(jid) }
function desativarGrupo(jid) { delGroupConfig(jid, CFG_KEY);      _gruposAtivos.delete(jid) }
function grupoAtivo(jid)     { return _gruposAtivos.has(jid) }

// ─── Carregar grupos ativos do banco ─────────────────────────────
function carregarGruposAtivos() {
  try {
    const rows = db
      .prepare(`SELECT group_jid FROM group_config WHERE key = ? AND value = '1'`)
      .all(CFG_KEY)
    return rows.map(r => r.group_jid)
  } catch {
    return []
  }
}

export { iniciar, ativarGrupo, desativarGrupo, grupoAtivo, carregarGruposAtivos, tick as _tick };