import { TOKEN_CP } from '../../config/tokens.js';

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — VIP / consultas_cloud.js                 \\
//   Conjunto de consultas via CloudPaniel.                \\
//   Disponível para: VIPs individuais, VIPs de grupo,    \\
//   e somente dentro de grupos (PV bloqueado no handler). \\
// ════════════════════════════════════════════════════════ \\

const BASE     = 'https://api.cloudpaniel.com.br/api/consulta'

const NEED_CPF11 = (q) => q && q.length === 11
const NEED_CNPJ  = (q) => q && q.length === 14
const NEED_CEP   = (q) => q && q.length === 8
const NEED_DDD   = (q) => q && q.length === 2

async function _fetchJson (url) {
  // Node 18+ tem fetch global.
  const r = await fetch(url)
  return await r.json()
}

async function _enviarTexto (ctx, txt) {
  return ctx.reply(String(txt || '❌ Sem retorno da API.'))
}

async function _enviarFoto (ctx, url, caption) {
  try {
    return ctx.conn.sendMessage(
      ctx.from,
      { image: { url }, caption: caption || '' },
      { quoted: ctx.msg }
    )
  } catch {
    return _enviarTexto(ctx, caption)
  }
}

// Dispatcher: cada chave é o nome/alias usado no chat.
// fn(ctx, q) executa a consulta.
const HANDLERS = {

  // ─── CPF (variantes que NÃO conflitam com cpf.js existente) ──
  'cpf-basica': async (ctx, q) => {
    const cpf = (q[0] || '').replace(/\D/g, '')
    if (!NEED_CPF11(cpf)) return ctx.reply(`❓ *Uso:* ${ctx.prefixo}cpf-basica <cpf>`)
    await ctx.reply('🔍 _Consultando CPF Básica..._')
    try {
      const d = await _fetchJson(`${BASE}/cpf/basica?Token=${TOKEN_CP}&q=${cpf}`)
      await _enviarTexto(ctx, d?.resultado?.formatado)
    } catch { await ctx.reply('❌ Não foi possível obter resultados com este módulo.') }
  },

  'cpf-sipni': async (ctx, q) => {
    const cpf = (q[0] || '').replace(/\D/g, '')
    if (!NEED_CPF11(cpf)) return ctx.reply(`❓ *Uso:* ${ctx.prefixo}sipni <cpf>`)
    await ctx.reply('🔍 _Consultando CPF SI-PNI..._')
    try {
      const d = await _fetchJson(`${BASE}/cpf/si-pni?Token=${TOKEN_CP}&q=${cpf}`)
      await _enviarTexto(ctx, d?.resultado?.formatado)
    } catch { await ctx.reply('❌ Não foi possível obter resultados com este módulo.') }
  },

  'cpf-credilink': async (ctx, q) => {
    const cpf = (q[0] || '').replace(/\D/g, '')
    if (!NEED_CPF11(cpf)) return ctx.reply(`❓ *Uso:* ${ctx.prefixo}credilink <cpf>`)
    await ctx.reply('🔍 _Consultando CPF Credilink..._')
    try {
      const d = await _fetchJson(`${BASE}/cpf/credilink?Token=${TOKEN_CP}&q=${cpf}`)
      await _enviarTexto(ctx, d?.resultado?.formatado)
    } catch { await ctx.reply('❌ Não foi possível obter resultados com este módulo.') }
  },

  'cpf-receita': async (ctx, q) => {
    const cpf = (q[0] || '').replace(/\D/g, '')
    if (!NEED_CPF11(cpf)) return ctx.reply(`❓ *Uso:* ${ctx.prefixo}receita <cpf>`)
    await ctx.reply('🔍 _Consultando CPF Receita..._')
    try {
      const d = await _fetchJson(`${BASE}/cpf/receita?Token=${TOKEN_CP}&q=${cpf}`)
      await _enviarTexto(ctx, d?.resultado?.formatado)
    } catch { await ctx.reply('❌ Não foi possível obter resultados com este módulo.') }
  },

  'cpf-biometria': async (ctx, q) => {
    const cpf = (q[0] || '').replace(/\D/g, '')
    if (!NEED_CPF11(cpf)) return ctx.reply(`❓ *Uso:* ${ctx.prefixo}biometria <cpf>`)
    await ctx.reply('🔍 _Consultando biometria..._')
    try {
      const d = await _fetchJson(`${BASE}/cpf/biometria?Token=${TOKEN_CP}&q=${cpf}`)
      await _enviarTexto(ctx, d?.resultado?.formatado)
    } catch { await ctx.reply('❌ Não foi possível obter resultados com este módulo.') }
  },

  // ─── NOME (variantes que NÃO conflitam com nome.js existente) ──
  'nome-abreviado': async (ctx, q) => {
    const nome = q.join(' ').trim()
    if (!nome) return ctx.reply(`❓ *Uso:* ${ctx.prefixo}abreviado <nome completo>`)
    await ctx.reply('🔍 _Consultando nome abreviado..._')
    try {
      const d = await _fetchJson(`${BASE}/nome/abreviado?Token=${TOKEN_CP}&q=${encodeURIComponent(nome)}`)
      await _enviarTexto(ctx, d?.resultado?.formatado)
    } catch { await ctx.reply('❌ Não foi possível obter resultados com este módulo.') }
  },

  'nome-credilink': async (ctx, q) => {
    const nome = q.join(' ').trim()
    if (!nome) return ctx.reply(`❓ *Uso:* ${ctx.prefixo}nome-credilink <nome completo>`)
    await ctx.reply('🔍 _Consultando nome credilink..._')
    try {
      const d = await _fetchJson(`${BASE}/nome/credilink?Token=${TOKEN_CP}&q=${encodeURIComponent(nome)}`)
      await _enviarTexto(ctx, d?.resultado?.formatado)
    } catch { await ctx.reply('❌ Não foi possível obter resultados com este módulo.') }
  },

  'nome-receita': async (ctx, q) => {
    const nome = q.join(' ').trim()
    if (!nome) return ctx.reply(`❓ *Uso:* ${ctx.prefixo}nome-receita <nome completo>`)
    await ctx.reply('🔍 _Consultando nome na Receita..._')
    try {
      const d = await _fetchJson(`${BASE}/nome/receita?Token=${TOKEN_CP}&q=${encodeURIComponent(nome)}`)
      await _enviarTexto(ctx, d?.resultado?.formatado)
    } catch { await ctx.reply('❌ Não foi possível obter resultados com este módulo.') }
  },

  // ─── PLACA ──────────────────────────────────────────────────
  'placa': async (ctx, q) => {
    const placa = (q[0] || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
    if (!placa || placa.length < 6) return ctx.reply(`❓ *Uso:* ${ctx.prefixo}placa <placa>`)
    await ctx.reply('🔍 _Consultando placa..._')
    try {
      const d = await _fetchJson(`${BASE}/placa/basica?Token=${TOKEN_CP}&q=${placa}`)
      await _enviarTexto(ctx, d?.resultado?.formatado)
    } catch { await ctx.reply('❌ Não foi possível obter resultados com este módulo.') }
  },

  'placa-informa': async (ctx, q) => {
    const placa = (q[0] || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
    if (!placa || placa.length < 6) return ctx.reply(`❓ *Uso:* ${ctx.prefixo}placa-informa <placa>`)
    await ctx.reply('🔍 _Consultando placa (informa)..._')
    try {
      const d = await _fetchJson(`${BASE}/placa/informa?Token=${TOKEN_CP}&q=${placa}`)
      await _enviarTexto(ctx, d?.resultado?.formatado)
    } catch { await ctx.reply('❌ Não foi possível obter resultados com este módulo.') }
  },

  'placa-tcu': async (ctx, q) => {
    const placa = (q[0] || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
    if (!placa || placa.length < 6) return ctx.reply(`❓ *Uso:* ${ctx.prefixo}placa-tcu <placa>`)
    await ctx.reply('🔍 _Consultando placa TCU..._')
    try {
      const d = await _fetchJson(`${BASE}/placa/tcu?Token=${TOKEN_CP}&q=${placa}`)
      await _enviarTexto(ctx, d?.resultado?.formatado)
    } catch { await ctx.reply('❌ Não foi possível obter resultados com este módulo.') }
  },

  // ─── FOTOS (UFs) ────────────────────────────────────────────
  // helper fechado abaixo
}

function _fotoUf (uf, label) {
  return async (ctx, q) => {
    const cpf = (q[0] || '').replace(/\D/g, '')
    if (!NEED_CPF11(cpf)) return ctx.reply(`❓ *Uso:* ${ctx.prefixo}foto-${uf} <cpf>`)
    await ctx.reply(`🔍 _Consultando foto ${label}..._`)
    try {
      const d = await _fetchJson(`${BASE}/foto/${uf}?Token=${TOKEN_CP}&q=${cpf}`)
      const fotos = d?.resultado?.dados?.outros?.foto_url || []
      const txt = d?.resultado?.formatado
      if (fotos.length > 0) await _enviarFoto(ctx, fotos[0], txt)
      else await _enviarTexto(ctx, txt)
    } catch { await ctx.reply('❌ Não foi possível obter resultados com este módulo.') }
  }
}

HANDLERS['foto']     = _fotoUf('sp', 'SP')
HANDLERS['foto-sp']  = HANDLERS['foto']
HANDLERS['foto-es']  = _fotoUf('es', 'ES')
HANDLERS['foto-ce']  = _fotoUf('ce', 'CE')
HANDLERS['foto-to']  = _fotoUf('to', 'TO')
HANDLERS['foto-rj']  = _fotoUf('rj', 'RJ')
HANDLERS['foto-ma']  = _fotoUf('ma', 'MA')
HANDLERS['foto-ms']  = _fotoUf('ms', 'MS')

// Foto nacional (rota diferente, tratamento próprio)
HANDLERS['foto-nacional'] = async (ctx, q) => {
  const cpf = (q[0] || '').replace(/\D/g, '')
  if (!NEED_CPF11(cpf)) return ctx.reply(`❓ *Uso:* ${ctx.prefixo}foto-nacional <cpf>`)
  await ctx.reply('🔍 _Consultando foto Nacional..._')
  try {
    const d = await _fetchJson(`${BASE}/foto/nacional?Token=${TOKEN_CP}&q=${cpf}`)
    if (!d?.ok) return ctx.reply('❌ Consulta não encontrada.')
    const foto  = d?.resultado?.dados?.outros?.foto_url
    const texto = d?.resultado?.formatado || '✅ Consulta concluída.'
    if (foto && typeof foto === 'string' && foto.startsWith('http')) {
      await _enviarFoto(ctx, foto, texto)
    } else {
      await _enviarTexto(ctx, texto)
    }
  } catch (e) {
    await ctx.reply('❌ Não foi possível obter resultados com este módulo.')
  }
}
HANDLERS['foto-nac'] = HANDLERS['foto-nacional']

// ─── VEÍCULO / DOCS ──────────────────────────────────────────
HANDLERS['chassi'] = async (ctx, q) => {
  const v = q[0]
  if (!v) return ctx.reply(`❓ *Uso:* ${ctx.prefixo}chassi <chassi>`)
  await ctx.reply('🔍 _Consultando chassi..._')
  try {
    const d = await _fetchJson(`${BASE}/chassi?Token=${TOKEN_CP}&q=${v}`)
    await _enviarTexto(ctx, d?.resultado?.formatado)
  } catch { await ctx.reply('❌ Não foi possível obter resultados com este módulo.') }
}

HANDLERS['motor'] = async (ctx, q) => {
  const v = q[0]
  if (!v) return ctx.reply(`❓ *Uso:* ${ctx.prefixo}motor <número do motor>`)
  await ctx.reply('🔍 _Consultando motor..._')
  try {
    const d = await _fetchJson(`${BASE}/motor?Token=${TOKEN_CP}&q=${v}`)
    await _enviarTexto(ctx, d?.resultado?.formatado)
  } catch { await ctx.reply('❌ Não foi possível obter resultados com este módulo.') }
}

HANDLERS['renavam'] = async (ctx, q) => {
  const v = (q[0] || '').replace(/\D/g, '')
  if (!v) return ctx.reply(`❓ *Uso:* ${ctx.prefixo}renavam <renavam>`)
  await ctx.reply('🔍 _Consultando renavam..._')
  try {
    const d = await _fetchJson(`${BASE}/renavam?Token=${TOKEN_CP}&q=${v}`)
    await _enviarTexto(ctx, d?.resultado?.formatado)
  } catch { await ctx.reply('❌ Não foi possível obter resultados com este módulo.') }
}

HANDLERS['cns'] = async (ctx, q) => {
  const v = (q[0] || '').replace(/\D/g, '')
  if (!v) return ctx.reply(`❓ *Uso:* ${ctx.prefixo}cns <número cns>`)
  await ctx.reply('🔍 _Consultando CNS..._')
  try {
    const d = await _fetchJson(`${BASE}/cns?Token=${TOKEN_CP}&q=${v}`)
    await _enviarTexto(ctx, d?.resultado?.formatado)
  } catch { await ctx.reply('❌ Não foi possível obter resultados com este módulo.') }
}

HANDLERS['pis'] = async (ctx, q) => {
  const v = (q[0] || '').replace(/\D/g, '')
  if (!v) return ctx.reply(`❓ *Uso:* ${ctx.prefixo}pis <número pis>`)
  await ctx.reply('🔍 _Consultando PIS/PASEP..._')
  try {
    const d = await _fetchJson(`${BASE}/pis?Token=${TOKEN_CP}&q=${v}`)
    await _enviarTexto(ctx, d?.resultado?.formatado)
  } catch { await ctx.reply('❌ Não foi possível obter resultados com este módulo.') }
}
HANDLERS['pasep'] = HANDLERS['pis']

HANDLERS['cnpj'] = async (ctx, q) => {
  const v = (q[0] || '').replace(/\D/g, '')
  if (!NEED_CNPJ(v)) return ctx.reply(`❓ *Uso:* ${ctx.prefixo}cnpj <cnpj>`)
  await ctx.reply('🔍 _Consultando CNPJ..._')
  try {
    const d = await _fetchJson(`${BASE}/cnpj-rico?Token=${TOKEN_CP}&q=${v}`)
    await _enviarTexto(ctx, d?.resultado?.formatado)
  } catch { await ctx.reply('❌ Não foi possível obter resultados com este módulo.') }
}

HANDLERS['empregos-cpf'] = async (ctx, q) => {
  const v = (q[0] || '').replace(/\D/g, '')
  if (!NEED_CPF11(v)) return ctx.reply(`❓ *Uso:* ${ctx.prefixo}empregos-cpf <cpf>`)
  await ctx.reply('🔍 _Consultando histórico de empregos..._')
  try {
    const d = await _fetchJson(`${BASE}/empregos?Token=${TOKEN_CP}&q=${v}`)
    await _enviarTexto(ctx, d?.resultado?.formatado)
  } catch { await ctx.reply('❌ Não foi possível obter resultados com este módulo.') }
}

HANDLERS['empregos-informa'] = async (ctx, q) => {
  const v = (q[0] || '').replace(/\D/g, '')
  if (!NEED_CPF11(v)) return ctx.reply(`❓ *Uso:* ${ctx.prefixo}empregos-informa <cpf>`)
  await ctx.reply('🔍 _Consultando empregos (informa)..._')
  try {
    const d = await _fetchJson(`${BASE}/empregos/informa?Token=${TOKEN_CP}&q=${v}`)
    await _enviarTexto(ctx, d?.resultado?.formatado)
  } catch { await ctx.reply('❌ Não foi possível obter resultados com este módulo.') }
}

// ─── Telefone variantes que NÃO conflitam com telefone.js ───
HANDLERS['fone-informa'] = async (ctx, q) => {
  const v = (q[0] || '').replace(/\D/g, '')
  if (!v) return ctx.reply(`❓ *Uso:* ${ctx.prefixo}fone-informa <número>`)
  await ctx.reply('🔍 _Consultando telefone (informa)..._')
  try {
    const d = await _fetchJson(`${BASE}/telefone/informa?Token=${TOKEN_CP}&q=${v}`)
    await _enviarTexto(ctx, d?.resultado?.formatado)
  } catch { await ctx.reply('❌ Não foi possível obter resultados com este módulo.') }
}
HANDLERS['telefone-informa'] = HANDLERS['fone-informa']

// ─── CEP / DDD / IP ──────────────────────────────────────────
HANDLERS['cep'] = async (ctx, q) => {
  const v = (q[0] || '').replace(/\D/g, '')
  if (!NEED_CEP(v)) return ctx.reply(`❓ *Uso:* ${ctx.prefixo}cep <cep>`)
  await ctx.reply('🔍 _Consultando CEP..._')
  try {
    const d = await _fetchJson(`${BASE}/cep?Token=${TOKEN_CP}&q=${v}`)
    if (!d?.ok) return ctx.reply('❌ CEP não encontrado.')
    const msg =
      `📮 *CONSULTA DE CEP*\n` +
      `🔎 _Pesquisa:_ \`${d.cep}\`\n` +
      `━━━━━━━━━━━━━━━━\n` +
      `• *Logradouro:* ${d.logradouro}\n` +
      `• *Complemento:* ${d.complemento || '—'}\n` +
      `• *Bairro:* ${d.bairro}\n` +
      `• *Cidade:* ${d.localidade}/${d.uf}\n` +
      `• *Estado:* ${d.estado}\n` +
      `• *Região:* ${d.regiao}\n` +
      `• *DDD:* ${d.ddd}\n` +
      `• *IBGE:* ${d.ibge}\n` +
      `━━━━━━━━━━━━━━━━\n` +
      `_Powered by Cloud Painel_`
    await ctx.reply(msg)
  } catch { await ctx.reply('❌ Não foi possível obter resultados com este módulo.') }
}

HANDLERS['ddd'] = async (ctx, q) => {
  const v = (q[0] || '').replace(/\D/g, '')
  if (!NEED_DDD(v)) return ctx.reply(`❓ *Uso:* ${ctx.prefixo}ddd <ddd>`)
  await ctx.reply('🔍 _Consultando DDD..._')
  try {
    const d = await _fetchJson(`${BASE}/ddd?Token=${TOKEN_CP}&q=${v}`)
    if (!d?.ok) return ctx.reply('❌ DDD não encontrado.')
    const cidades = (d.cities || []).join(', ')
    const msg =
      `📞 *CONSULTA DE DDD*\n` +
      `🔎 _Pesquisa:_ \`${d.ddd}\`\n` +
      `━━━━━━━━━━━━━━━━\n` +
      `• *Estado:* ${d.state}\n` +
      `• *Total de cidades:* ${(d.cities || []).length}\n\n` +
      `*🏙️ Cidades:*\n${cidades}\n` +
      `━━━━━━━━━━━━━━━━\n` +
      `_Powered by Cloud Painel_`
    await ctx.reply(msg)
  } catch { await ctx.reply('❌ Não foi possível obter resultados com este módulo.') }
}

HANDLERS['ip'] = async (ctx, q) => {
  const v = q[0]
  if (!v) return ctx.reply(`❓ *Uso:* ${ctx.prefixo}ip <endereço ip>`)
  await ctx.reply('🔍 _Consultando IP..._')
  try {
    const d = await _fetchJson(`${BASE}/ip?Token=${TOKEN_CP}&q=${v}`)
    if (!d?.ok) return ctx.reply('❌ IP não encontrado.')
    const msg =
      `🌐 *CONSULTA DE IP*\n` +
      `🔎 _Pesquisa:_ \`${d.ip}\`\n` +
      `━━━━━━━━━━━━━━━━\n` +
      `• *País:* ${d.country} (${d.country_code})\n` +
      `• *Região:* ${d.regiao || d.region}\n` +
      `• *Cidade:* ${d.city}\n` +
      `• *CEP:* ${d.zip}\n` +
      `• *Latitude:* ${d.latitude}\n` +
      `• *Longitude:* ${d.longitude}\n` +
      `• *Fuso horário:* ${d.timezone}\n\n` +
      `*🔌 Conexão:*\n` +
      `• *ISP:* ${d.connection?.isp}\n` +
      `• *Org:* ${d.connection?.org}\n` +
      `• *ASN:* ${d.connection?.asn}\n` +
      `━━━━━━━━━━━━━━━━\n` +
      `_Powered by Cloud Painel_`
    await ctx.reply(msg)
  } catch { await ctx.reply('❌ Não foi possível obter resultados com este módulo.') }
}

// ─── Aliases adicionais para retro-compatibilidade ──────────
HANDLERS['basica']    = HANDLERS['cpf-basica']
HANDLERS['sipni']     = HANDLERS['cpf-sipni']
HANDLERS['pni']       = HANDLERS['cpf-sipni']
HANDLERS['credilink'] = HANDLERS['cpf-credilink']
HANDLERS['receita']   = HANDLERS['cpf-receita']
HANDLERS['biometria'] = HANDLERS['cpf-biometria']
HANDLERS['abreviado'] = HANDLERS['nome-abreviado']
HANDLERS['receita-nome'] = HANDLERS['nome-receita']

// ─── Export — UM comando único registrado por todos os aliases ──
const ALIASES = Object.keys(HANDLERS).filter(k => k !== 'consultas-cloud')

export default {
  nome:       'consultas-cloud',
  aliases:    ALIASES,
  desc:       'Pacote de consultas CloudPaniel (VIP).',
  categoria:  'consulta',
  soGrupo:    true,

  executar: async (ctx) => {
    const chave = String(ctx.comandoNome || '').toLowerCase()
    const fn = HANDLERS[chave]
    if (!fn) return ctx.reply('❌ Consulta desconhecida.')
    return fn(ctx, ctx.args || [])
  },
}
