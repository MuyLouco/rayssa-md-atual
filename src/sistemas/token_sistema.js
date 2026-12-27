import http from "node:http";
import * as tokenDB from "./token.js";
import * as aluguelMod from "./aluguel.js";
import * as saldoMod from "./saldo.js";

// ╔══════════════════════════════════════════════════════════════╗
// ║   RAYSSA MD — token_sistema.js  [CORRIGIDO]                 ║
// ║   Fluxo PV + API HTTP (http nativo, sem Express)            ║
// ║   Teste grátis: 3 dias | Rota /admin/alugueis unificada     ║
// ╰› 

// ── Lê do .env (dotenv já foi carregado no index.js) ┣━━━━━━━━━━━━━━
const SITE_SECRET       = process.env.SITE_SECRET_KEY    || 'rayssa-md-chave-2024'
const TOKEN_PORT        = Number(process.env.TOKEN_PORT  || 3002)
const SITE_URL          = String(process.env.SITE_URL    || '/').trim()
const TESTE_THROTTLE_MS = Number(process.env.TESTE_THROTTLE_MS || 24 * 60 * 60 * 1000)

// CORS: origens permitidas (separadas por vírgula no .env)
// Exemplo: CORS_ORIGINS=
// Use * para liberar tudo (não recomendado em produção)
const ALLOWED_ORIGINS = (process.env.CORS_ORIGINS || '')
  .split(',').map(s => s.trim()).filter(Boolean)

// ┣━━━━━━━━━━━━━━
function getClientIp(req) {
  const xff = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()
  return xff || req.headers['cf-connecting-ip'] || req.headers['x-real-ip'] || req.socket.remoteAddress || 'unknown'
}
function fmtDur(ms) {
  const m = Math.ceil(ms / 60000)
  if (m < 60) return m + ' min'
  const h = Math.ceil(m / 60)
  if (h < 24) return h + 'h'
  return Math.ceil(h / 24) + 'd'
}

// ── Conexão Baileys ┣━━━━━━━━━━━━━━
let _conn = null
function setConn(conn) {
  _conn = conn
  iniciarCron()
  iniciarServidor()
}

// ── Formatação ┣━━━━━━━━━━━━━━
function fmtData(ts) {
  if (!ts) return '—'
  return new Date(ts).toLocaleDateString('pt-BR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

function send(conn, jid, texto) {
  try { conn.sendMessage(jid, { text: texto }) } catch {}
}

// ── Processar mensagem no PV ┣━━━━━━━━━━━━━━
async function processarTokenPV({ conn, from, body, msg }) {
  const texto    = String(body || '').trim()
  const user_jid = from

  const sessao = tokenDB.getSessaoToken(user_jid)
  if (sessao) return await etapaLink({ conn, from, body, msg }, sessao, texto)

  const token = tokenDB.detectarToken(texto)
  if (!token) return false

  const dados = tokenDB.getToken(token)

  if (!dados) {
    await send(conn, user_jid, `╭━━━ ❌ *TOKEN INVÁLIDO*\n│\n├› Token não encontrado.\n├› Verifique se copiou corretamente.\n│\n╰› 💜 Rayssa MD`)
    return true
  }
  if (dados.erro === 'ja_usado') {
    await send(conn, user_jid, `╭━━━ ❌ *TOKEN JÁ USADO*\n│\n├› Este token já foi ativado.\n├› Suporte: wa.me/${process.env.SUPORTE_NUM || "559991412263"}\n│\n╰› 💜 Rayssa MD`)
    return true
  }
  if (dados.erro === 'expirado') {
    await send(conn, user_jid, `╭━━━ ⏰ *TOKEN EXPIRADO*\n│\n├› Token vencido (válido por 24h).\n├› Suporte: wa.me/${process.env.SUPORTE_NUM || "559991412263"}\n│\n╰› 💜 Rayssa MD`)
    return true
  }

  tokenDB.setSessaoToken(user_jid, token)
  const tipoLabel = dados.tipo === 'teste' ? '🆓 TESTE GRÁTIS — 3 DIAS' : '✅ PLANO PAGO'

  await send(conn, user_jid,
    `╭━━━ ${tipoLabel}\n` +
    `│\n` +
    `├› 🛡️ *Rayssa MD* reconheceu seu token!\n` +
    `├› 📦 Plano: *${dados.duracao_dias} dias*\n` +
    `├› 🔑 Token: \`${token}\`\n` +
    `│\n` +
    (dados.tipo === 'teste'
      ? `├› ℹ️ Estamos em desenvolvimento — algumas\n│    funções podem ter bugs. Obrigado\n│    por testar e nos ajudar a melhorar!\n│\n`
      : '') +
    `╰┣━━━━━━━━━━━━━━╯\n\n` +
    `📎 Envie agora o *link do grupo* para ativar:\n\nhttps://chat.whatsapp.com/...`)

  return true
}

// ── Etapa link ┣━━━━━━━━━━━━━━
async function etapaLink({ conn, from, msg }, sessao, texto) {
  const user_jid = from

  if (/cancelar|sair/i.test(texto)) {
    tokenDB.delSessaoToken(user_jid)
    await send(conn, user_jid, `✅ Cancelado. Envie o token novamente quando quiser ativar.`)
    return true
  }

  const match      = String(texto).match(/chat\.whatsapp\.com\/([A-Za-z0-9_-]+)/)
  const inviteCode = match?.[1] || msg?.message?.groupInviteMessage?.inviteCode || null

  if (!inviteCode) {
    await send(conn, user_jid, `❓ *Link inválido.*\n\nFormato esperado:\nhttps://chat.whatsapp.com/...\n\nOu envie *cancelar*.`)
    return true
  }

  const dadosToken = tokenDB.getToken(sessao.token)
  if (!dadosToken || dadosToken.erro) {
    tokenDB.delSessaoToken(user_jid)
    await send(conn, user_jid, `❌ Token inválido. Use *!alugar* para ver planos.`)
    return true
  }

  await send(conn, user_jid, `⏳ Entrando no grupo...`)

  try {
    const resp     = await conn.groupAcceptInvite(inviteCode)
    const grupoJid = typeof resp === 'string' ? resp : (resp?.id || resp?.gid)
    if (!grupoJid) throw new Error('JID não retornado')

    let nomeGrupo = ''
    try { const meta = await conn.groupMetadata(grupoJid); nomeGrupo = meta?.subject || '' } catch {}
    const expira_em = tokenDB.ativarAluguel(user_jid, grupoJid, sessao.token, dadosToken.duracao_dias, nomeGrupo)
    tokenDB.marcarUsado(sessao.token, user_jid, grupoJid)
    tokenDB.delSessaoToken(user_jid)

    const numero      = user_jid.replace('@s.whatsapp.net', '').replace('@lid', '')
    const origemLabel = dadosToken.tipo === 'teste' ? '🆓 Teste grátis (3 dias)' : `✅ ${dadosToken.duracao_dias} dias`

    await send(conn, user_jid,
      `╭━━━ ✅ *RAYSSA MD ATIVADA!*\n` +
      `│\n` +
      `├› 🛡️ Bot ativo no grupo!\n` +
      `├› 📦 Plano: *${origemLabel}*\n` +
      `├› 📆 Expira em: *${fmtData(expira_em)}*\n` +
      `│\n` +
      `├› 🌐 Site: ${SITE_URL}\n` +
      `├› Suporte: wa.me/${process.env.SUPORTE_NUM || "559991412263"}\n` +
      `│\n` +
      `╰› 💜 Obrigado por escolher a Rayssa MD!`)

    try {
      await conn.sendMessage(grupoJid, {
        text:
          `╭━━━ 🛡️ *RAYSSA MD ATIVADA*\n` +
          `│\n` +
          `├› @${numero} ativou a Rayssa MD!\n` +
          `├› 📦 Plano: *${origemLabel}*\n` +
          `├› 📆 Expira: *${fmtData(expira_em)}*\n` +
          `│\n` +
          `╰› ✨ Estou aqui para moderar e proteger o grupo!`,
        mentions: [user_jid],
      })
    } catch {}

  } catch (e) {
    console.error('[RAYMD TOKEN] erro grupo:', e.message)
    await send(conn, user_jid,
      `❌ Não consegui entrar no grupo.\n\nVerifique o link e tente novamente.\nSuporte: wa.me/${process.env.SUPORTE_NUM || "559991412263"}`)
  }

  return true
}

// ── Cron de expirações ┣━━━━━━━━━━━━━━
let _cronStarted = false
function iniciarCron() {
  if (_cronStarted) return
  _cronStarted = true
  setInterval(async () => {
    if (!_conn) return
    try {
      const { expirados, aviso3d, aviso1d } = tokenDB.processarExpiracoes()
      for (const a of aviso3d) {
        try {
          await _conn.sendMessage(a.user_jid,  { text: `⚠️ *Rayssa MD expira em 3 dias.*\nRenove: ${SITE_URL}` })
          await _conn.sendMessage(a.grupo_jid, { text: `⚠️ *Rayssa MD expira em 3 dias.* Contate o admin para renovar.` })
        } catch {}
      }
      for (const a of aviso1d) {
        try {
          await _conn.sendMessage(a.user_jid,  { text: `⚠️ *Rayssa MD expira HOJE!\nRenove agora: ${SITE_URL}` })
          await _conn.sendMessage(a.grupo_jid, { text: `⚠️ *Rayssa MD expira HOJE!*` })
        } catch {}
      }
      for (const a of expirados) {
        try {
          await _conn.sendMessage(a.grupo_jid, { text: `╭━━━ ❌ *RAYSSA MD EXPIRADA*\n│\n├› O plano acabou.\n├› Renove em: ${SITE_URL}\n│\n╰› 💜 Rayssa MD` })
          await new Promise(r => setTimeout(r, 1500))
          await _conn.groupLeave(a.grupo_jid).catch(() => {})
        } catch {}
        try { await _conn.sendMessage(a.user_jid, { text: `❌ *Rayssa MD expirou no grupo.*\nRenove em: ${SITE_URL}` }) } catch {}
      }
    } catch {}
  }, 60_000)
}

// ── Aluguéis unificados (site + bot) ┣━━━━━━━━━━━━━━
function getAlugueisUnificados() {
  let lista = []
  try {
    const rows = tokenDB._db
      ? tokenDB._db.prepare('SELECT * FROM alugueis_token ORDER BY ativado_em DESC').all()
      : []
    for (const r of rows) {
      lista.push({
        grupo_jid:    r.grupo_jid,
        user_jid:     r.user_jid,
        cliente:      r.user_jid,
        nome_grupo:   r.nome_grupo || '',
        tipo:         r.duracao_dias <= 3 ? 'teste' : 'pago',
        duracao_dias: r.duracao_dias,
        ativado_em:   r.ativado_em,
        expira_em:    r.expira_em,
        status:       r.status,
        token:        r.token,
        origem:       'site',
      })
    }
  } catch {}

  if (_conn && _conn.groupMetadata) {
    for (const item of lista) {
      if (item.nome_grupo || !item.grupo_jid) continue
      try {
        const cached = _conn.chats?.[item.grupo_jid] || _conn.store?.chats?.get?.(item.grupo_jid)
        if (cached?.name) item.nome_grupo = cached.name
      } catch {}
    }
  }

  try {
    const botRows    = aluguelMod.listAluguel ? aluguelMod.listAluguel() : []
    const jaIncluidos = new Set(lista.map(i => i.grupo_jid))
    for (const r of botRows) {
      if (jaIncluidos.has(r.group_jid)) continue
      const expMs = r.added_at * 1000 + r.horas * 3600000
      lista.push({
        grupo_jid:    r.group_jid,
        user_jid:     r.cliente || '',
        cliente:      r.cliente || '',
        nome_grupo:   r.nome_grupo || '',
        tipo:         r.cortesia ? 'teste' : 'pago',
        duracao_dias: Math.ceil(r.horas_total / 24),
        ativado_em:   r.added_at * 1000,
        expira_em:    expMs,
        status:       r.horas <= 0 ? 'expirado' : 'ativo',
        token:        '',
        origem:       'bot',
      })
    }
  } catch {}

  return lista
}

// ── API HTTP nativa ┣━━━━━━━━━━━━━━
let _serverStarted = false
function iniciarServidor() {
  if (_serverStarted) return
  _serverStarted = true

  const testeIPs = new Map()

  // ── CORS ┣━━━━━━━━━━━━━━
  function setCors(req, res) {
    const origin  = req.headers.origin || ''
    // Aceita se lista tem '*' OU se origin bate exatamente com algum item
    const aceitar = ALLOWED_ORIGINS.includes('*') || ALLOWED_ORIGINS.includes(origin)
    res.setHeader('Access-Control-Allow-Origin',  aceitar ? (origin || '*') : (ALLOWED_ORIGINS[0] || '*'))
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, x-site-key')
    res.setHeader('Access-Control-Allow-Credentials', 'true')
    res.setHeader('Access-Control-Max-Age', '86400')
  }

  const server = http.createServer((req, res) => {
    // Preflight CORS
    if (req.method.toUpperCase() === 'OPTIONS') {
      setCors(req, res)
      res.writeHead(204)
      res.end()
      return
    }

    let body = ''
    req.on('data', d => { body += d })
    req.on('end', async () => {
      const url    = req.url.split('?')[0]
      const method = req.method.toUpperCase()
      const key    = String(req.headers['x-site-key'] || '').trim()
      const authed = key === String(SITE_SECRET).trim()

      function json(status, data) {
        setCors(req, res)
        res.writeHead(status, { 'Content-Type': 'application/json' })
        res.end(JSON.stringify(data))
      }

      let parsed = {}
      try { parsed = JSON.parse(body) } catch {}

      // ── POST /token/criar ┣━━━━━━━━━━━━━━
      if (method === 'POST' && url === '/token/criar') {
        if (!authed) return json(401, { erro: 'Não autorizado' })
        const { plano_id, duracao_dias, valor, payment_id, tipo = 'pago' } = parsed
        if (!plano_id || !duracao_dias || valor == null)
          return json(400, { erro: 'plano_id, duracao_dias e valor obrigatórios' })
        const token = tokenDB.criarToken({ plano_id, duracao_dias, valor, tipo, payment_id })
        return json(200, { ok: true, token, bot: 'raymd' })
      }

      // ── POST /token/teste ┣━━━━━━━━━━━━━━
      if (method === 'POST' && url === '/token/teste') {
        const ip    = getClientIp(req)
        const agora = Date.now()
        if (testeIPs.size > 5000) {
          for (const [k, v] of testeIPs) if (agora - v > TESTE_THROTTLE_MS) testeIPs.delete(k)
        }
        const last = testeIPs.get(ip)
        if (last && agora - last < TESTE_THROTTLE_MS) {
          const resta = TESTE_THROTTLE_MS - (agora - last)
          return json(429, { erro: `Você já gerou um teste recentemente. Tente novamente em ${fmtDur(resta)}.` })
        }
        testeIPs.set(ip, agora)
        const token = tokenDB.criarToken({ plano_id: 0, duracao_dias: 3, valor: 0, tipo: 'teste' })
        return json(200, { ok: true, token, bot: 'raymd', mensagem: 'Token de teste válido por 3 dias.' })
      }

      // ── GET /token/status/:token ┣━━━━━━━━━━━━━━
      if (method === 'GET' && url.startsWith('/token/status/')) {
        if (!authed) return json(401, { erro: 'Não autorizado' })
        const t = url.replace('/token/status/', '')
        const d = tokenDB.getToken(t)
        return json(200, d ? { encontrado: true, ...d } : { encontrado: false })
      }

      // ── GET /token/listar ┣━━━━━━━━━━━━━━
      if (method === 'GET' && url === '/token/listar') {
        if (!authed) return json(401, { erro: 'Não autorizado' })
        return json(200, tokenDB.listarTokens())
      }

      // ── GET /admin/stats ┣━━━━━━━━━━━━━━
      if (method === 'GET' && url === '/admin/stats') {
        if (!authed) return json(401, { erro: 'Não autorizado' })
        const todos    = tokenDB.listarTokens()
        const alugueis = getAlugueisUnificados()
        const grupos   = alugueis.filter(a => a.status === 'ativo').length
        const receita  = todos
          .filter(t => t.tipo !== 'teste' && t.usado)
          .reduce((s, t) => s + (t.valor || 0), 0)
        return json(200, {
          total:   todos.length,
          ativos:  todos.filter(t => t.tipo !== 'teste' && !t.usado).length,
          testes:  todos.filter(t => t.tipo === 'teste').length,
          usados:  todos.filter(t => t.usado).length,
          grupos,
          receita: receita.toFixed(2),
        })
      }

      // ── GET /admin/tokens ┣━━━━━━━━━━━━━━
      if (method === 'GET' && url === '/admin/tokens') {
        if (!authed) return json(401, { erro: 'Não autorizado' })
        return json(200, tokenDB.listarTokens())
      }

      // ── GET /admin/alugueis ┣━━━━━━━━━━━━━━
      if (method === 'GET' && url === '/admin/alugueis') {
        if (!authed) return json(401, { erro: 'Não autorizado' })
        return json(200, getAlugueisUnificados())
      }

      // ── GET /config/textos ┣━━━━━━━━━━━━━━
      if (method === 'GET' && url === '/config/textos') {
        if (!authed) return json(401, { erro: 'Não autorizado' })
        return json(200, {
          bv_pv:       process.env.BV_PV_TEXT || '',
          suporte_num: process.env.SUPORTE_NUM || '559991412263',
          site_url:    SITE_URL,
        })
      }

      // ── POST /config/textos ┣━━━━━━━━━━━━━━
      if (method === 'POST' && url === '/config/textos') {
        if (!authed) return json(401, { erro: 'Não autorizado' })
        const { bv_pv, suporte_num, site_url } = parsed
        if (bv_pv        != null) process.env.BV_PV_TEXT   = String(bv_pv).slice(0, 2000)
        if (suporte_num  != null) process.env.SUPORTE_NUM  = String(suporte_num).replace(/\D/g, '').slice(0, 20)
        if (site_url     != null) process.env.SITE_URL      = String(site_url).slice(0, 300)
        return json(200, { ok: true })
      }

      // ── POST /admin/aluguel/cancelar ┣━━━━━━━━━━━━━━
      if (method === 'POST' && url === '/admin/aluguel/cancelar') {
        if (!authed) return json(401, { erro: 'Não autorizado' })
        const { grupo_jid } = parsed
        if (!grupo_jid) return json(400, { erro: 'grupo_jid obrigatório' })
        try {
          tokenDB._db.prepare(
            "UPDATE alugueis_token SET status='cancelado' WHERE grupo_jid=? AND status='ativo'"
          ).run(grupo_jid)
          // Tenta notificar o grupo
          if (_conn) {
            try {
              await _conn.sendMessage(grupo_jid, {
                text: `╭━━━ ❌ *RAYSSA MD CANCELADA*\n│\n├› Seu aluguel foi cancelado pelo administrador.\n├› Contato: wa.me/${process.env.SUPORTE_NUM || "559991412263"}\n│\n╰› 💜 Rayssa MD`,
              })
              await new Promise(r => setTimeout(r, 1500))
              await _conn.groupLeave(grupo_jid).catch(() => {})
            } catch {}
          }
          return json(200, { ok: true, msg: 'Aluguel cancelado.' })
        } catch (e) {
          return json(500, { erro: e.message })
        }
      }

      // ── POST /admin/aluguel/estender ┣━━━━━━━━━━━━━━
      if (method === 'POST' && url === '/admin/aluguel/estender') {
        if (!authed) return json(401, { erro: 'Não autorizado' })
        const { grupo_jid, dias_extra } = parsed
        if (!grupo_jid || !dias_extra || isNaN(Number(dias_extra)))
          return json(400, { erro: 'grupo_jid e dias_extra obrigatórios' })
        const extra = Math.abs(Number(dias_extra))
        if (extra < 1 || extra > 365) return json(400, { erro: 'dias_extra deve ser entre 1 e 365' })
        try {
          const aluguel = tokenDB._db.prepare(
            "SELECT * FROM alugueis_token WHERE grupo_jid=? AND status='ativo' ORDER BY expira_em DESC LIMIT 1"
          ).get(grupo_jid)
          if (!aluguel) return json(404, { erro: 'Nenhum aluguel ativo encontrado para esse grupo.' })
          const novoExpira = aluguel.expira_em + extra * 24 * 60 * 60 * 1000
          const novosDias  = aluguel.duracao_dias + extra
          tokenDB._db.prepare(
            "UPDATE alugueis_token SET expira_em=?, duracao_dias=? WHERE id=?"
          ).run(novoExpira, novosDias, aluguel.id)
          if (_conn) {
            try {
              await _conn.sendMessage(aluguel.user_jid, {
                text: `╭━━━ ✅ *ALUGUEL ESTENDIDO*\n│\n├› +${extra} dias adicionados!\n├› Nova expiração: *${fmtData(novoExpira)}*\n│\n╰› 💜 Rayssa MD`,
              })
            } catch {}
          }
          return json(200, { ok: true, nova_expira: novoExpira, dias_total: novosDias })
        } catch (e) {
          return json(500, { erro: e.message })
        }
      }

      // ── POST /admin/aluguel/editar ┣━━━━━━━━━━━━━━
      if (method === 'POST' && url === '/admin/aluguel/editar') {
        if (!authed) return json(401, { erro: 'Não autorizado' })
        const { grupo_jid, nova_expira_em, novo_status } = parsed
        if (!grupo_jid) return json(400, { erro: 'grupo_jid obrigatório' })
        try {
          const aluguel = tokenDB._db.prepare(
            "SELECT * FROM alugueis_token WHERE grupo_jid=? ORDER BY expira_em DESC LIMIT 1"
          ).get(grupo_jid)
          if (!aluguel) return json(404, { erro: 'Aluguel não encontrado.' })
          const sets = []
          const vals = []
          if (nova_expira_em != null && !isNaN(Number(nova_expira_em))) {
            sets.push('expira_em=?')
            vals.push(Number(nova_expira_em))
          }
          if (novo_status && ['ativo','cancelado','expirado'].includes(novo_status)) {
            sets.push('status=?')
            vals.push(novo_status)
          }
          if (!sets.length) return json(400, { erro: 'Nada para atualizar.' })
          vals.push(aluguel.id)
          tokenDB._db.prepare(`UPDATE alugueis_token SET ${sets.join(',')} WHERE id=?`).run(...vals)
          return json(200, { ok: true })
        } catch (e) {
          return json(500, { erro: e.message })
        }
      }

      // ── POST /admin/token/cancelar ┣━━━━━━━━━━━━━━
      if (method === 'POST' && url === '/admin/token/cancelar') {
        if (!authed) return json(401, { erro: 'Não autorizado' })
        const { token } = parsed
        if (!token) return json(400, { erro: 'token obrigatório' })
        try {
          tokenDB._db.prepare("UPDATE tokens SET usado=1, usado_em=? WHERE token=? AND usado=0")
            .run(Date.now(), token)
          return json(200, { ok: true })
        } catch (e) {
          return json(500, { erro: e.message })
        }
      }


      // ── GET /admin/bot/status ┣━━━━━━━━━━━━━━
      // Retorna status do bot: online, uptime, versão, grupos ativos
      if (method === 'GET' && url === '/admin/bot/status') {
        if (!authed) return json(401, { erro: 'Não autorizado' })
        const alugueis = getAlugueisUnificados()
        const gruposAtivos = alugueis.filter(a => a.status === 'ativo').length
        let grupos = []
        try {
          if (_conn && _conn.groupFetchAllParticipating) {
            const gps = await _conn.groupFetchAllParticipating()
            grupos = Object.keys(gps || {}).map(jid => ({
              jid,
              nome: gps[jid].subject || jid,
              membros: (gps[jid].participants || []).length,
            }))
          }
        } catch {}
        return json(200, {
          online: !!_conn,
          uptime_ms: process.uptime() * 1000,
          uptime: Math.floor(process.uptime()),
          grupos_ativos: gruposAtivos,
          grupos_conectados: grupos.length,
          grupos,
          memoria_mb: Math.round(process.memoryUsage().rss / 1024 / 1024),
          node_version: process.version,
          timestamp: Date.now(),
        })
      }

      // ── POST /admin/transmissao ┣━━━━━━━━━━━━━━
      // Envia mensagem para todos os grupos ativos (ou grupo específico)
      if (method === 'POST' && url === '/admin/transmissao') {
        if (!authed) return json(401, { erro: 'Não autorizado' })
        if (!_conn) return json(503, { erro: 'Bot offline — sem conexão Baileys.' })
        const { texto, grupo_jid } = parsed
        if (!texto || !String(texto).trim()) return json(400, { erro: 'texto obrigatório' })
        const msg = String(texto).trim().slice(0, 4096)
        let enviados = 0, erros = 0

        if (grupo_jid) {
          // Envio para um grupo específico
          try {
            await _conn.sendMessage(grupo_jid, { text: msg })
            enviados = 1
          } catch (e) {
            return json(500, { erro: `Falha ao enviar: ${e.message}` })
          }
        } else {
          // Broadcast para todos os grupos ativos
          const alugueis = getAlugueisUnificados()
          const ativos = alugueis.filter(a => a.status === 'ativo' && a.grupo_jid)
          for (const a of ativos) {
            try {
              await _conn.sendMessage(a.grupo_jid, { text: msg })
              enviados++
              await new Promise(r => setTimeout(r, 600)) // throttle
            } catch { erros++ }
          }
        }
        return json(200, { ok: true, enviados, erros })
      }

      // ── GET /admin/saldo/:numero ┣━━━━━━━━━━━━━━
      // Retorna saldo de um usuário pelo número (ex: 5548...)
      if (method === 'GET' && url.startsWith('/admin/saldo/')) {
        if (!authed) return json(401, { erro: 'Não autorizado' })
        const numero = url.replace('/admin/saldo/', '').replace(/\D/g, '')
        if (!numero) return json(400, { erro: 'Número inválido' })
        try {
          const jid = `${numero}@s.whatsapp.net`
          const user = saldoMod.getOrCreateSaldo ? saldoMod.getOrCreateSaldo(jid) : null
          // fallback: query direto no db
          const row = tokenDB._db.prepare('SELECT * FROM saldo_usuarios WHERE user_jid=?').get(jid)
          if (!row) return json(200, { encontrado: false, numero, saldo: 0 })
          const txs = tokenDB._db.prepare(
            'SELECT * FROM saldo_transacoes WHERE user_jid=? ORDER BY timestamp DESC LIMIT 20'
          ).all(jid)
          return json(200, { encontrado: true, numero, ...row, historico: txs })
        } catch (e) {
          return json(500, { erro: e.message })
        }
      }

      // ── POST /admin/saldo/ajustar ┣━━━━━━━━━━━━━━
      // Adiciona ou remove RC de um usuário
      if (method === 'POST' && url === '/admin/saldo/ajustar') {
        if (!authed) return json(401, { erro: 'Não autorizado' })
        const { numero, valor, motivo } = parsed
        if (!numero || valor == null || isNaN(Number(valor)))
          return json(400, { erro: 'numero e valor obrigatórios' })
        try {
          const jid = `${String(numero).replace(/\D/g, '')}@s.whatsapp.net`
          const rc = Number(valor)
          if (rc > 0) {
            await saldoMod.creditarSaldo(jid, rc, motivo || 'ajuste_admin', 'ajuste')
          } else if (rc < 0) {
            await saldoMod.debitarSaldo(jid, Math.abs(rc), motivo || 'ajuste_admin', 'ajuste')
          }
          const row = tokenDB._db.prepare('SELECT saldo FROM saldo_usuarios WHERE user_jid=?').get(jid)
          // Notifica o usuário no WA se bot online
          if (_conn) {
            const sinal = rc > 0 ? '+' : ''
            const txt = `╭━━━ 💰 *SALDO AJUSTADO*\n│\n├› ${sinal}${rc} RC (${motivo || 'ajuste admin'})\n├› Saldo atual: 🪙 ${row?.saldo?.toFixed(2) || '?'} RC\n│\n╰› 💜 Rayssa MD`
            try { await _conn.sendMessage(jid, { text: txt }) } catch {}
          }
          return json(200, { ok: true, novo_saldo: row?.saldo })
        } catch (e) {
          return json(500, { erro: e.message })
        }
      }

      // ── GET /admin/saldo/lista ┣━━━━━━━━━━━━━━
      // Lista os top 50 usuários por saldo
      if (method === 'GET' && url === '/admin/saldo/lista') {
        if (!authed) return json(401, { erro: 'Não autorizado' })
        try {
          const rows = tokenDB._db.prepare(
            'SELECT user_jid, saldo, gasto_total, recarga_total, tier, created_at FROM saldo_usuarios ORDER BY saldo DESC LIMIT 50'
          ).all()
          return json(200, rows)
        } catch (e) {
          return json(500, { erro: e.message })
        }
      }

      // ── POST /admin/grupo/entrar ┣━━━━━━━━━━━━━━
      // Faz o bot entrar em um grupo pelo link
      if (method === 'POST' && url === '/admin/grupo/entrar') {
        if (!authed) return json(401, { erro: 'Não autorizado' })
        if (!_conn) return json(503, { erro: 'Bot offline' })
        const { link } = parsed
        if (!link) return json(400, { erro: 'link obrigatório' })
        try {
          const code = link.split('/').pop().trim()
          const result = await _conn.groupAcceptInvite(code)
          return json(200, { ok: true, grupo_jid: result })
        } catch (e) {
          return json(500, { erro: e.message })
        }
      }

      // ── POST /admin/grupo/sair ┣━━━━━━━━━━━━━━
      // Faz o bot sair de um grupo
      if (method === 'POST' && url === '/admin/grupo/sair') {
        if (!authed) return json(401, { erro: 'Não autorizado' })
        if (!_conn) return json(503, { erro: 'Bot offline' })
        const { grupo_jid, motivo } = parsed
        if (!grupo_jid) return json(400, { erro: 'grupo_jid obrigatório' })
        try {
          if (motivo) {
            try { await _conn.sendMessage(grupo_jid, { text: `╭━━━ 👋 *SAINDO*\n│\n├› ${motivo}\n╰› 💜 Rayssa MD` }) } catch {}
            await new Promise(r => setTimeout(r, 1000))
          }
          await _conn.groupLeave(grupo_jid)
          return json(200, { ok: true })
        } catch (e) {
          return json(500, { erro: e.message })
        }
      }

      // ── GET /admin/grupo/info/:jid ┣━━━━━━━━━━━━━━
      // Metadados de um grupo específico
      if (method === 'GET' && url.startsWith('/admin/grupo/info/')) {
        if (!authed) return json(401, { erro: 'Não autorizado' })
        if (!_conn) return json(503, { erro: 'Bot offline' })
        const jid = decodeURIComponent(url.replace('/admin/grupo/info/', ''))
        try {
          const meta = await _conn.groupMetadata(jid)
          return json(200, {
            jid,
            nome: meta.subject,
            descricao: meta.desc,
            membros: meta.participants.length,
            admins: meta.participants.filter(p => p.admin).map(p => p.id),
            criado_em: meta.creation * 1000,
            criado_por: meta.owner,
            restrito: meta.restrict,
          })
        } catch (e) {
          return json(500, { erro: e.message })
        }
      }

      // ── POST /admin/msg/pv ┣━━━━━━━━━━━━━━
      // Envia mensagem privada para um número via bot
      if (method === 'POST' && url === '/admin/msg/pv') {
        if (!authed) return json(401, { erro: 'Não autorizado' })
        if (!_conn) return json(503, { erro: 'Bot offline' })
        const { numero, texto } = parsed
        if (!numero || !texto) return json(400, { erro: 'numero e texto obrigatórios' })
        try {
          const jid = `${String(numero).replace(/\D/g, '')}@s.whatsapp.net`
          await _conn.sendMessage(jid, { text: String(texto).trim().slice(0, 4096) })
          return json(200, { ok: true })
        } catch (e) {
          return json(500, { erro: e.message })
        }
      }

      // ── GET /admin/logs/atividade ┣━━━━━━━━━━━━━━
      // Estatísticas de mensagens dos últimos 7 dias (por dia)
      if (method === 'GET' && url === '/admin/logs/atividade') {
        if (!authed) return json(401, { erro: 'Não autorizado' })
        try {
          const rows = tokenDB._db.prepare(`
            SELECT
              DATE(timestamp/1000, 'unixepoch', 'localtime') as dia,
              COUNT(*) as total
            FROM messages_log
            WHERE timestamp > ?
            GROUP BY dia
            ORDER BY dia ASC
          `).all(Date.now() - 7 * 24 * 3600 * 1000)
          return json(200, rows)
        } catch (e) {
          return json(500, { erro: e.message })
        }
      }

      // ── GET /admin/receita/historico ┣━━━━━━━━━━━━━━
      // Histórico de recargas / receita
      if (method === 'GET' && url === '/admin/receita/historico') {
        if (!authed) return json(401, { erro: 'Não autorizado' })
        try {
          const rows = tokenDB._db.prepare(`
            SELECT user_jid, valor, descricao, referencia, timestamp
            FROM saldo_transacoes
            WHERE tipo IN ('recarga','compra')
            ORDER BY timestamp DESC
            LIMIT 100
          `).all()
          return json(200, rows)
        } catch (e) {
          return json(500, { erro: e.message })
        }
      }


      json(404, { erro: 'Rota não encontrada' })
    })
  })

  server.on('error', (e) => {
    console.error('[TOKEN API] Erro no servidor:', e.message)
    if (e.code === 'EADDRINUSE') {
      console.error(`[TOKEN API] Porta ${TOKEN_PORT} já está em uso! Verifique se o bot já está rodando.`)
    }
  })

  server.listen(TOKEN_PORT, '0.0.0.0', () => {
    console.log(`[RAYSSA MD TOKEN] ✅ API rodando na porta ${TOKEN_PORT}`)
    console.log(`[RAYSSA MD TOKEN] 🔑 SITE_SECRET_KEY: ${SITE_SECRET.slice(0, 6)}...`)
    console.log(`[RAYSSA MD TOKEN] 🌐 CORS permitido para: ${ALLOWED_ORIGINS.join(', ')}`)
  })
}

export { processarTokenPV, setConn };