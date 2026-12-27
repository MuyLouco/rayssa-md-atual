import { listVip, listVipGrupos, delVipGrupo } from "../../sistemas/vip.js";
import { enviarBotoes, enviarBottomSheet, btn } from "../../ajudantes/botoes.js";
import { modoTexto } from "../../ajudantes/sessao_escolha.js";
import { wrapReply } from "../../nucleo/ui_visual.js";
import { box } from "../../sistemas/box.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — dono/listvip.js
//   !listvip         → menu com botões (grupos VIP / usuários VIP)
//   !listvip usuarios → lista usuários VIP
//   !listvip grupos   → lista grupos VIP
//   !listvip link <n> → link de convite do n-º grupo VIP
//   !listvip cancelar <n> → remove VIP do n-º grupo
// ════════════════════════════════════════════════════════

// ─── Cache de última lista de grupos VIP (para link/cancelar por índice) ───
const _lastVipGruposList = new Map()

// ─── Resolve LID → número real ──────────────────────────
let _allGroupsCache = { at: 0, list: [] }
async function _listarTodosGrupos(conn) {
  const agora = Date.now()
  if (agora - _allGroupsCache.at < 60_000 && _allGroupsCache.list.length) {
    return _allGroupsCache.list
  }
  try {
    const all = await conn.groupFetchAllParticipating()
    _allGroupsCache = { at: agora, list: Object.values(all || {}) }
  } catch { _allGroupsCache = { at: agora, list: [] } }
  return _allGroupsCache.list
}
function _matchLidEmParticipants(parts, lidId) {
  for (const p of (parts || [])) {
    const lidField = (p.lid || '').split('@')[0]
    const idField  = (p.id  || '').endsWith('@lid') ? p.id.split('@')[0] : ''
    if (lidField === lidId || idField === lidId) {
      const real = (p.id && !p.id.endsWith('@lid')) ? p.id : (p.phoneNumber || p.jid || '')
      const num  = String(real).replace(/@(s\.whatsapp\.net|lid)$/, '').replace(/\D/g, '')
      if (num) return num
    }
  }
  return null
}
async function _resolverLidParaNumero(conn, lidId) {
  if (!lidId) return null
  try {
    const grupos = await _listarTodosGrupos(conn)
    for (const g of grupos) {
      const hit = _matchLidEmParticipants(g?.participants, lidId)
      if (hit) return hit
    }
  } catch {}
  return null
}

// ─── Pega nome do grupo via metadata (com fallback) ──────
async function _getNomeGrupo(conn, jid) {
  try {
    const meta = await conn.groupMetadata(jid)
    return meta?.subject || null
  } catch {}
  return null
}

// ─── Renderiza usuários VIP (com fix de LID) ────────────
async function renderUsuarios(lista, conn) {
  if (!lista.length) {
    return {
      text: `╭━━━ 👑 𝐕𝐈𝐏 𝐔𝐒𝐔Á𝐑𝐈𝐎𝐒\n├› Nenhum usuário VIP cadastrado.\n╰› \n\n_© Muylouco Labs · Rayssa MD 🩷_`,
      mentions: [],
    }
  }

  const mentions = []
  let msg =
    `╭━━━ 👑 𝐕𝐈𝐏 𝐔𝐒𝐔Á𝐑𝐈𝐎𝐒\n` +
    `├› 📊 Total: ${lista.length}\n` +
    `╰› \n`

  for (let i = 0; i < lista.length; i++) {
    const v       = lista[i]
    const rawJid  = v.user_jid || ''
    const isLid   = rawJid.endsWith('@lid')
    const rawId   = rawJid.replace(/@(s\.whatsapp\.net|lid)$/, '').replace(/\D/g, '')
    const diasN   = Number(v.dias)
    const dias    = v.infinito ? '∞ Infinito' : `${diasN} dia${diasN !== 1 ? 's' : ''}`
    const tipo    = v.advanced ? '⭐ Advanced' : 'Padrão'

    let numeroReal = isLid ? null : rawId
    if (isLid && rawId) {
      numeroReal = await _resolverLidParaNumero(conn, rawId)
    }

    const numExibir = numeroReal || rawId

    msg += `┃\n`
    if (numExibir) {
      const mentionJid = `${numExibir}@s.whatsapp.net`
      mentions.push(mentionJid)
      msg += `├› *${i + 1}.* wa.me/${numExibir}\n`
    } else {
      msg += `├› *${i + 1}.* _(sem número)_\n`
    }
    msg += `├› ⏳ ${dias}  •  ${tipo}\n`
    msg += `├› ┣━━━━━━━━━━━━━━\n`
  }

  msg += `\n_© Muylouco Labs · Rayssa MD 🩷_`
  return { text: msg, mentions }
}

// ─── Renderiza grupos VIP ────────────────────────────────
async function renderGrupos(lista, conn, donosJids, userJid) {
  if (!lista.length) {
    return {
      text: `╭━━━ 👑 𝐕𝐈𝐏 𝐆𝐑𝐔𝐏𝐎𝐒\n├› Nenhum grupo VIP cadastrado.\n╰› \n\n_© Muylouco Labs · Rayssa MD 🩷_`,
      mentions: [],
    }
  }

  // Salva lista para uso por índice em link/cancelar
  if (userJid) _lastVipGruposList.set(userJid, lista)

  const mentions = []
  let msg =
    `╭━━━ 👑 𝐕𝐈𝐏 𝐆𝐑𝐔𝐏𝐎𝐒\n` +
    `├› 📊 Total: ${lista.length}\n` +
    `╰› \n`

  for (let i = 0; i < lista.length; i++) {
    const g       = lista[i]
    const jidFull = g.group_jid.includes('@g.us') ? g.group_jid : `${g.group_jid}@g.us`
    const jidPuro = jidFull.replace('@g.us', '')
    const diasN   = Number(g.dias)
    const dias    = g.infinito ? '∞ Infinito' : `${diasN} dia${diasN !== 1 ? 's' : ''}`
    const tipo    = g.advanced ? '⭐ Advanced' : 'Padrão'
    const idx     = i + 1

    // Nome do grupo
    const nomeGrupo = await _getNomeGrupo(conn, jidFull)

    // quem assinou
    const addedByRaw = (g.added_by || '').trim()
    const isDono     = !addedByRaw || (donosJids || []).some(d => d === addedByRaw)
    let assinanteLinha = ''

    if (isDono) {
      assinanteLinha = `├› 👤 Adicionado pelo dono\n`
    } else {
      const isLid     = addedByRaw.endsWith('@lid')
      const rawId     = addedByRaw.replace(/@(s\.whatsapp\.net|lid)$/, '').replace(/\D/g, '')
      let numReal     = isLid ? null : rawId
      if (isLid && rawId) numReal = await _resolverLidParaNumero(conn, rawId)
      const numExibir = numReal || rawId
      if (numExibir) {
        mentions.push(`${numExibir}@s.whatsapp.net`)
        assinanteLinha = `├› 👤 Assinante: wa.me/${numExibir}\n`
      } else {
        assinanteLinha = `├› 👤 Assinante: _(desconhecido)_\n`
      }
    }

    msg += `┃\n`
    msg += `├› *${idx}.* ${nomeGrupo ? `📛 *${nomeGrupo}*` : `\`${jidPuro}\``}\n`
    if (nomeGrupo) msg += `├› 🪪 \`${jidPuro}\`\n`
    msg += assinanteLinha
    msg += `├› ⏳ ${dias}  •  ${tipo}\n`
    msg += `├› 🔗 *listvip link ${idx}*  •  🗑️ *listvip cancelar ${idx}*\n`
    msg += `├› ┣━━━━━━━━━━━━━━\n`
  }

  msg += `\n_© Muylouco Labs · Rayssa MD 🩷_`
  return { text: msg, mentions }
}

// ─── Comando ─────────────────────────────────────────────
export default {
  nome:      'listvip',
  aliases:   ['listavip', 'viplist', 'vipers'],
  apenasDono: true,

  executar: async (ctx) => {
    if (!ctx.eDono) return ctx.reply(wrapReply('👑 Este comando é exclusivo do meu dono.'))

    const userJid  = ctx.autorJid || ctx.from || ctx.jid
    const scope    = (ctx.args[0] || '').toLowerCase()

    // ── listvip link <n> ──
    if (scope === 'link') {
      const idx  = parseInt(ctx.args[1] || '0', 10) - 1
      const last = _lastVipGruposList.get(userJid) || listVipGrupos()
      if (idx < 0 || idx >= last.length) {
        return ctx.reply(wrapReply(`🩷 Índice inválido. Use *!listvip grupos* primeiro e depois *!listvip link <número>*.`))
      }
      const g       = last[idx]
      const jidFull = g.group_jid.includes('@g.us') ? g.group_jid : `${g.group_jid}@g.us`
      try {
        const code = await ctx.conn.groupInviteCode(jidFull)
        const link = `https://chat.whatsapp.com/${code}`
        const nome = await _getNomeGrupo(ctx.conn, jidFull)
        return ctx.reply(wrapReply(box('🔗 LINK DO GRUPO VIP', [
          nome ? `📛 ${nome}` : `🪪 ${jidFull.split('@')[0]}`,
          ``,
          `🔗 ${link}`,
        ])))
      } catch (e) {
        return ctx.reply(wrapReply(`🩷 Não consegui pegar o link: ${e.message}`))
      }
    }

    // ── listvip cancelar <n> ──
    if (scope === 'cancelar' || scope === 'cancel' || scope === 'del') {
      const idx  = parseInt(ctx.args[1] || '0', 10) - 1
      const last = _lastVipGruposList.get(userJid) || listVipGrupos()
      if (idx < 0 || idx >= last.length) {
        return ctx.reply(wrapReply(`🩷 Índice inválido. Use *!listvip grupos* primeiro e depois *!listvip cancelar <número>*.`))
      }
      const g       = last[idx]
      const jidFull = g.group_jid.includes('@g.us') ? g.group_jid : `${g.group_jid}@g.us`
      const nome    = await _getNomeGrupo(ctx.conn, jidFull)
      delVipGrupo(jidFull)
      _lastVipGruposList.delete(userJid)
      return ctx.reply(wrapReply(box('🗑️ VIP CANCELADO', [
        nome ? `📛 ${nome}` : `🪪 ${jidFull.split('@')[0]}`,
        ``,
        `✅ VIP do grupo removido com sucesso.`,
      ])))
    }

    // ── sub-view: usuários ──
    if (['usuarios', 'usuario', 'u', 'users'].includes(scope)) {
      const lista = listVip()
      const { text, mentions } = await renderUsuarios(lista, ctx.conn)
      return ctx.conn.sendMessage(ctx.jid, { text: wrapReply(text), mentions }, { quoted: ctx.msg })
    }

    // ── sub-view: grupos ──
    if (['grupos', 'grupo', 'g', 'groups'].includes(scope)) {
      const lista     = listVipGrupos()
      const donosJids = ctx.donos || []
      const { text, mentions } = await renderGrupos(lista, ctx.conn, donosJids, userJid)
      return ctx.conn.sendMessage(ctx.jid, { text: wrapReply(text), mentions }, { quoted: ctx.msg })
    }

    // ── menu: iOS/sem botões → texto direto, senão bottom sheet ──
    if (modoTexto(ctx)) {
      return ctx.reply(wrapReply(
        `╭━━━ 👑 𝐋𝐈𝐒𝐓𝐀 𝐕𝐈𝐏\n` +
        `├› Escolha a opção:\n` +
        `├› • *!listvip grupos* — grupos VIP ativos\n` +
        `├› • *!listvip usuarios* — usuários VIP ativos\n` +
        `╰› 🩷 Rayssa MD`
      ));
    }
    await enviarBottomSheet(ctx, {
      body:
        `╭━━━ 👑 𝐋𝐈𝐒𝐓𝐀 𝐕𝐈𝐏\n` +
        `├› Escolha a opção abaixo:\n` +
        `╰› `,
      footer:    `_© Muylouco Labs · Rayssa MD 🩷_`,
      listTitle: '〘 Escolha a opção 〙',
      sections:  [{
        title: '𝐓𝐢𝐩𝐨𝐬 𝐝𝐞 𝐕𝐈𝐏',
        rows: [
          { title: '🏘️ 𝐆𝐫𝐮𝐩𝐨𝐬 𝐕𝐈𝐏',   description: 'Ver grupos com VIP ativo',   id: `${ctx.prefixo}listvip grupos`   },
          { title: '👤 𝐔𝐬𝐮á𝐫𝐢𝐨𝐬 𝐕𝐈𝐏', description: 'Ver usuários com VIP ativo', id: `${ctx.prefixo}listvip usuarios` },
        ],
      }],
    })
  },
}
