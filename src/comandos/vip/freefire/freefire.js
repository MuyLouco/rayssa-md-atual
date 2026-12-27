import { TOKEN_CP } from '../../../config/tokens.js'

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — VIP / freefire/freefire.js                \\
//   Comandos Free Fire via CloudPaniel.                   \\
//   Disponível para: VIPs individuais, VIPs de grupo.     \\
// ════════════════════════════════════════════════════════ \\

const BASE_FF = 'https://api.cloudpaniel.com.br/api/freefire'

async function _fetchJson(url) {
  const r = await fetch(url)
  return r.json()
}

// ─── Helpers de formatação ───────────────────────────────

function _rankLabel(rank) {
  const tabela = {
    0: 'Sem rank', 301: 'Bronze I', 302: 'Bronze II', 303: 'Bronze III',
    304: 'Prata I', 305: 'Prata II', 306: 'Prata III',
    307: 'Ouro I', 308: 'Ouro II', 309: 'Ouro III',
    310: 'Platina I', 311: 'Platina II', 312: 'Platina III',
    313: 'Diamante I', 314: 'Diamante II', 315: 'Diamante III',
    316: 'Heroico', 317: 'Grand Mestre', 318: 'Desafiante',
  }
  return tabela[rank] || `Rank ${rank}`
}

function _ts(unix) {
  if (!unix || unix === '0' || unix === 1) return 'N/A'
  const d = new Date(Number(unix) * 1000)
  return d.toLocaleDateString('pt-BR') + ' às ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
}

const HANDLERS = {

  // ─── INFO / PERFIL ──────────────────────────────────────
  'ff-info': async (ctx, args) => {
    const uid = args[0]
    if (!uid) return ctx.reply(
      `❓ *Uso:* ${ctx.prefixo}ff-info <UID>\n` +
      `_Exemplo:_ \`${ctx.prefixo}ff-info 123456789\`\n\n` +
      `Aliases: \`${ctx.prefixo}ff-perfil\` · \`${ctx.prefixo}ff-stalker\``
    )
    await ctx.reply('🔎 _Consultando perfil Free Fire..._')
    try {
      const d = await _fetchJson(`${BASE_FF}/info?uid=${uid}&Token=${TOKEN_CP}`)
      if (!d.ok) return ctx.reply('❌ Não foi possível encontrar esse perfil. Verifique o UID.')

      const c  = d.resultado.conta_basica
      const sc = d.resultado.social

      const rankBR = _rankLabel(c.rank)
      const rankCS = _rankLabel(c.rank_cs)
      const ultimoLogin = _ts(c.ultimo_login)
      const criadoEm    = _ts(c.criado_em)

      const texto =
        `🔥 *Perfil Free Fire*\n` +
        `━━━━━━━━━━━━━━━━━━━━\n` +
        `👤 *Apelido:* ${c.apelido}\n` +
        `🆔 *UID:* ${c.id_conta}\n` +
        `🌍 *Região:* ${c.regiao}\n` +
        `⭐ *Nível:* ${c.nivel} _(${c.exp.toLocaleString('pt-BR')} XP)_\n` +
        `\n` +
        `🏆 *Rank BR:* ${rankBR} _(${c.pontos_rank} pts)_\n` +
        `🎯 *Rank CS:* ${rankCS} _(${c.pontos_rank_cs} pts)_\n` +
        `\n` +
        `❤️ *Curtidas:* ${c.curtidas_recebidas.toLocaleString('pt-BR')}\n` +
        `🎖️ *Total Emblemas:* ${c.total_emblemas}\n` +
        `🕹️ *Versão do Jogo:* ${c.versao_jogo}\n` +
        `\n` +
        (sc?.signature ? `💬 *Bio:* ${sc.signature}\n` : '') +
        `\n` +
        `📅 *Conta criada em:* ${criadoEm}\n` +
        `🕐 *Último login:* ${ultimoLogin}\n` +
        `━━━━━━━━━━━━━━━━━━━━\n` +
        `_Powered by CloudPaniel_`

      await ctx.reply(texto)
    } catch {
      await ctx.reply('❌ Falha na requisição.')
    }
  },

  // ─── LIKES ──────────────────────────────────────────────
  'ff-likes': async (ctx, args) => {
    const uid = args[0]
    if (!uid) return ctx.reply(
      `❓ *Uso:* ${ctx.prefixo}ff-likes <UID>\n` +
      `_Envia likes para o perfil do UID informado._\n\n` +
      `Aliases: \`${ctx.prefixo}ff-like\` · \`${ctx.prefixo}ff-enviarlikes\``
    )
    await ctx.reply('🔥 _Enviando likes..._')
    try {
      const d = await _fetchJson(`${BASE_FF}/likes/v1?uid=${uid}&Token=${TOKEN_CP}`)
      if (!d.ok) return ctx.reply('❌ Não foi possível enviar likes.')

      const r = d.resultado
      const ganhos = r.curtidas_ganhas > 0 ? `+${r.curtidas_ganhas}` : '0'

      const texto =
        `❤️ *Likes Enviados!*\n` +
        `━━━━━━━━━━━━━━━━━━━━\n` +
        `👤 *Jogador:* ${r.apelido}\n` +
        `🆔 *UID:* ${r.id_conta}\n` +
        `\n` +
        `📊 *Antes:* ${r.curtidas_antes.toLocaleString('pt-BR')}\n` +
        `📈 *Depois:* ${r.curtidas_depois.toLocaleString('pt-BR')}\n` +
        `✨ *Ganhos:* ${ganhos} curtidas\n` +
        `\n` +
        `⏰ *Cooldown:* ${d.cooldown_definido_por || '24h'}\n` +
        `⚡ *Expira em:* ${r.expira_em}\n` +
        `━━━━━━━━━━━━━━━━━━━━\n` +
        `_Powered by CloudPaniel_`

      await ctx.reply(texto)
    } catch {
      await ctx.reply('❌ Erro ao enviar likes.')
    }
  },

  // ─── COOLDOWN / STATUS ──────────────────────────────────
  'ff-status': async (ctx, args) => {
    const uid = args[0]
    if (!uid) return ctx.reply(
      `❓ *Uso:* ${ctx.prefixo}ff-status <UID>\n` +
      `_Verifica o cooldown/status do envio de likes._\n\n` +
      `Alias: \`${ctx.prefixo}ff-cooldown\``
    )
    await ctx.reply('⏳ _Verificando cooldown..._')
    try {
      const d = await _fetchJson(`${BASE_FF}/likes/status?uid=${uid}&Token=${TOKEN_CP}`)
      if (!d.ok) return ctx.reply('❌ Erro ao verificar status.')

      const r = d.resultado || d

      const texto =
        `⏳ *Status de Likes*\n` +
        `━━━━━━━━━━━━━━━━━━━━\n` +
        `🆔 *UID:* ${uid}\n` +
        `\n` +
        (r.apelido   ? `👤 *Jogador:* ${r.apelido}\n`          : '') +
        (r.cooldown  ? `⏰ *Cooldown:* ${r.cooldown}\n`        : '') +
        (r.disponivel !== undefined
          ? `✅ *Disponível:* ${r.disponivel ? 'Sim' : 'Não'}\n`
          : '') +
        (r.mensagem  ? `💬 *Status:* ${r.mensagem}\n`          : '') +
        `━━━━━━━━━━━━━━━━━━━━\n` +
        `_Powered by CloudPaniel_`

      await ctx.reply(texto)
    } catch {
      await ctx.reply('❌ Falha na verificação.')
    }
  },

  // ─── SKINS / COSMÉTICOS ─────────────────────────────────
  'ff-skins': async (ctx, args) => {
    const uid = args[0]
    if (!uid) return ctx.reply(
      `❓ *Uso:* ${ctx.prefixo}ff-skins <UID>\n` +
      `_Lista cosméticos e skins do perfil._\n\n` +
      `Aliases: \`${ctx.prefixo}ff-skin\` · \`${ctx.prefixo}ff-cosmeticos\``
    )
    await ctx.reply('🎭 _Buscando skins..._')
    try {
      const d = await _fetchJson(`${BASE_FF}/skins?uid=${uid}&Token=${TOKEN_CP}`)
      if (!d.ok) return ctx.reply('❌ Erro ao buscar skins.')

      const r = d.resultado
      const score = r.score

      // Texto resumo
      const texto =
        `🎭 *Skins do Perfil*\n` +
        `━━━━━━━━━━━━━━━━━━━━\n` +
        `🆔 *UID:* ${uid}\n` +
        `👗 *Total de skins:* ${r.total}\n` +
        `⭐ *Score da conta:* ${score.value}/${score.max} — _${score.rotulo}_\n` +
        `━━━━━━━━━━━━━━━━━━━━\n` +
        (r.skins.map((s, i) => `${i + 1}. ${s.nome}`).join('\n')) + '\n' +
        `━━━━━━━━━━━━━━━━━━━━\n` +
        `_Powered by CloudPaniel_`

      await ctx.reply(texto)

      // Carrossel de imagens das skins
      if (r.skins.length > 0) {
        const midias = r.skins.map((s) => ({
          image: { url: s.url_imagem },
          caption: `🎭 *${s.nome}*`,
        }))

        await ctx.envio.album(ctx.from, midias)
      }
    } catch (e) {
      await ctx.reply('❌ Falha na consulta.')
    }
  },

  // ─── LIKES V3 ───────────────────────────────────────────
  'ff-likesv3': async (ctx, args) => {
    const uid = args[0]
    if (!uid) return ctx.reply(
      `❓ *Uso:* ${ctx.prefixo}ff-likesv3 <UID>\n` +
      `_Envio de likes via método Telegram v3._\n\n` +
      `Aliases: \`${ctx.prefixo}ff-like3\` · \`${ctx.prefixo}ff-tlgrmlikes\``
    )
    await ctx.reply('🚀 _Enviando likes (v3)..._')
    try {
      const d = await _fetchJson(`${BASE_FF}/likes/v3?uid=${uid}&Token=${TOKEN_CP}`)
      if (!d.ok) return ctx.reply('❌ Falha ao enviar likes v3.')

      const r = d.resultado || d
      const ganhos = (r.curtidas_ganhas ?? 0) > 0 ? `+${r.curtidas_ganhas}` : '0'

      const texto =
        `🚀 *Likes V3 Enviados!*\n` +
        `━━━━━━━━━━━━━━━━━━━━\n` +
        `👤 *Jogador:* ${r.apelido || uid}\n` +
        `🆔 *UID:* ${r.id_conta || uid}\n` +
        `\n` +
        `📊 *Antes:* ${(r.curtidas_antes ?? '?').toLocaleString?.('pt-BR') ?? r.curtidas_antes}\n` +
        `📈 *Depois:* ${(r.curtidas_depois ?? '?').toLocaleString?.('pt-BR') ?? r.curtidas_depois}\n` +
        `✨ *Ganhos:* ${ganhos} curtidas\n` +
        `⏰ *Cooldown:* ${d.cooldown_definido_por || '24h'}\n` +
        `━━━━━━━━━━━━━━━━━━━━\n` +
        `_Powered by CloudPaniel_`

      await ctx.reply(texto)
    } catch {
      await ctx.reply('❌ Erro na execução.')
    }
  },

  // ─── BAN CHECK ──────────────────────────────────────────
  'ff-ban': async (ctx, args) => {
    const uid = args[0]
    if (!uid) return ctx.reply(
      `❓ *Uso:* ${ctx.prefixo}ff-ban <UID>\n` +
      `_Verifica se o UID está banido no Free Fire._\n\n` +
      `Aliases: \`${ctx.prefixo}ff-verban\` · \`${ctx.prefixo}ff-checkban\``
    )
    await ctx.reply('🛡️ _Verificando banimento..._')
    try {
      const d = await _fetchJson(`${BASE_FF}/verificacao/ban?uid=${uid}&Token=${TOKEN_CP}`)
      if (!d.ok) return ctx.reply('❌ Erro na verificação de ban.')

      const r  = d.resultado || d
      const banido = r.banido ?? r.banned ?? r.is_banned ?? false

      const texto =
        `🛡️ *Verificação de Ban*\n` +
        `━━━━━━━━━━━━━━━━━━━━\n` +
        `🆔 *UID:* ${uid}\n` +
        `\n` +
        `${banido ? '🚫 *Status: BANIDO*' : '✅ *Status: Sem ban*'}\n` +
        (r.motivo   ? `📋 *Motivo:* ${r.motivo}\n`           : '') +
        (r.data_ban ? `📅 *Data do ban:* ${_ts(r.data_ban)}\n` : '') +
        `━━━━━━━━━━━━━━━━━━━━\n` +
        `_Powered by CloudPaniel_`

      await ctx.reply(texto)
    } catch {
      await ctx.reply('❌ Falha na consulta.')
    }
  },

  // ─── BIO COLORIDA ───────────────────────────────────────
  'ff-bio': async (ctx, args) => {
    const text = args.join(' ').trim()
    if (!text) return ctx.reply(
      `❓ *Uso:* ${ctx.prefixo}ff-bio <texto>\n` +
      `_Gera uma bio colorida para Free Fire._\n\n` +
      `Aliases: \`${ctx.prefixo}ff-biocolor\` · \`${ctx.prefixo}ff-biocolorida\``
    )
    await ctx.reply('🎨 _Gerando bio colorida..._')
    try {
      const d = await _fetchJson(`${BASE_FF}/bio-colorida?text=${encodeURIComponent(text)}&Token=${TOKEN_CP}`)
      if (!d.ok) return ctx.reply('❌ Erro ao gerar bio.')

      const r = d.resultado

      const texto =
        `🎨 *Bio Colorida Gerada!*\n` +
        `━━━━━━━━━━━━━━━━━━━━\n` +
        `📝 *Original:* ${text}\n` +
        `\n` +
        `✨ *Bio:*\n${r.bio}\n` +
        `\n` +
        `📏 *Caracteres:* ${r.length}/${r.limite_caracteres}\n` +
        `━━━━━━━━━━━━━━━━━━━━\n` +
        `_Cole a bio acima no seu perfil Free Fire_`

      await ctx.reply(texto)
    } catch {
      await ctx.reply('❌ Falha na geração.')
    }
  },

  // ─── CODIGUINS ──────────────────────────────────────────
  'ff-codiguins': async (ctx, args) => {
    const q = args.join(' ').trim()
    if (!q) return ctx.reply(
      `❓ *Uso:* ${ctx.prefixo}ff-codiguins <busca>\n` +
      `_Pesquisa codiguins de Free Fire._\n\n` +
      `Aliases: \`${ctx.prefixo}ff-codiguim\` · \`${ctx.prefixo}ff-codigos\``
    )
    await ctx.reply('🔎 _Buscando codiguins..._')
    try {
      const d = await _fetchJson(`${BASE_FF}/codiguim-search?q=${encodeURIComponent(q)}&Token=${TOKEN_CP}`)
      if (!d.ok) return ctx.reply('❌ Erro ao buscar codiguins.')

      const r = d.resultado
      const lista = Array.isArray(r)
        ? r
        : (r.codiguins || r.codes || r.items || [])

      if (!lista.length) return ctx.reply(`🔎 Nenhum codiguim encontrado para: *${q}*`)

      const itens = lista
        .slice(0, 20)
        .map((c, i) => {
          const codigo = c.codigo || c.code || c.id || c
          const nome   = c.nome   || c.name || ''
          return `${i + 1}. \`${codigo}\`${nome ? ' — ' + nome : ''}`
        })
        .join('\n')

      const texto =
        `🎁 *Codiguins Free Fire*\n` +
        `━━━━━━━━━━━━━━━━━━━━\n` +
        `🔎 *Busca:* ${q}\n` +
        `📦 *Resultados:* ${lista.length}\n` +
        `━━━━━━━━━━━━━━━━━━━━\n` +
        itens + '\n' +
        `━━━━━━━━━━━━━━━━━━━━\n` +
        `_Powered by CloudPaniel_`

      await ctx.reply(texto)
    } catch {
      await ctx.reply('❌ Falha na busca.')
    }
  },

  // ─── RANK ───────────────────────────────────────────────
  'ff-rank': async (ctx, args) => {
    const uid = args[0]
    if (!uid) return ctx.reply(
      `❓ *Uso:* ${ctx.prefixo}ff-rank <UID>\n` +
      `_Consulta o rank do jogador no Free Fire._\n\n` +
      `Alias: \`${ctx.prefixo}ff-ranking\``
    )
    await ctx.reply('📊 _Consultando rank..._')
    try {
      const d = await _fetchJson(`${BASE_FF}/rank?uid=${uid}&Token=${TOKEN_CP}`)
      if (!d.ok) return ctx.reply('❌ Erro ao buscar rank.')

      const r = d.resultado || d

      const texto =
        `📊 *Rank Free Fire*\n` +
        `━━━━━━━━━━━━━━━━━━━━\n` +
        `🆔 *UID:* ${uid}\n` +
        (r.apelido    ? `👤 *Jogador:* ${r.apelido}\n`                 : '') +
        `\n` +
        (r.rank_br !== undefined    ? `🏆 *Rank BR:* ${_rankLabel(r.rank_br)} _(${r.pontos_br ?? 0} pts)_\n`  : '') +
        (r.rank_cs !== undefined    ? `🎯 *Rank CS:* ${_rankLabel(r.rank_cs)} _(${r.pontos_cs ?? 0} pts)_\n`  : '') +
        (r.rank_max !== undefined   ? `🥇 *Rank Máx:* ${_rankLabel(r.rank_max)}\n`   : '') +
        `━━━━━━━━━━━━━━━━━━━━\n` +
        `_Powered by CloudPaniel_`

      await ctx.reply(texto)
    } catch {
      await ctx.reply('❌ Falha na consulta de rank.')
    }
  },
}

// ─── Aliases ────────────────────────────────────────────────
HANDLERS['ff-perfil']      = HANDLERS['ff-info']
HANDLERS['ff-stalker']     = HANDLERS['ff-info']
HANDLERS['ff-like']        = HANDLERS['ff-likes']
HANDLERS['ff-enviarlikes'] = HANDLERS['ff-likes']
HANDLERS['ff-cooldown']    = HANDLERS['ff-status']
HANDLERS['ff-skin']        = HANDLERS['ff-skins']
HANDLERS['ff-cosmeticos']  = HANDLERS['ff-skins']
HANDLERS['ff-like3']       = HANDLERS['ff-likesv3']
HANDLERS['ff-tlgrmlikes']  = HANDLERS['ff-likesv3']
HANDLERS['ff-verban']      = HANDLERS['ff-ban']
HANDLERS['ff-checkban']    = HANDLERS['ff-ban']
HANDLERS['ff-biocolor']    = HANDLERS['ff-bio']
HANDLERS['ff-biocolorida'] = HANDLERS['ff-bio']
HANDLERS['ff-codiguim']    = HANDLERS['ff-codiguins']
HANDLERS['ff-codigos']     = HANDLERS['ff-codiguins']
HANDLERS['ff-ranking']     = HANDLERS['ff-rank']

const ALIASES = Object.keys(HANDLERS).filter(k => k !== 'ff-info')

export default {
  nome:      'ff-info',
  aliases:   ALIASES,
  desc:      'Comandos Free Fire via CloudPaniel (VIP).',
  categoria: 'freefire',

  executar: async (ctx) => {
    const chave = String(ctx.comandoNome || '').toLowerCase()
    const fn = HANDLERS[chave]
    if (!fn) return ctx.reply('❌ Comando Free Fire desconhecido.')
    return fn(ctx, ctx.args || [])
  },
}
