import { extractNumber, toJid, getParticipantId, isGroupAdmin, isBotGroupAdmin } from "./utils.js";
import { isDono } from "./permissoes.js";

// ════════════════════════════════════════════════════════ \\
//         RAYSSA MD v3.5 — utils/grupo.js               \\
//   Compatível com Baileys 7.x — LID + phoneNumber        \\
// ════════════════════════════════════════════════════════ \\



// ─── RESOLVER JID REAL DE UM PARTICIPANTE ┣━━━━━━━━━━━━━━ \\
// Retorna o JID que o Baileys aceita para groupParticipantsUpdate
// Prefere @s.whatsapp.net, cai pra phoneNumber, depois lid
function resolverJidParticipante(p, groupMeta) {
  // Se já é string (número puro ou JID)
  if (typeof p === "string") return toJid(extractNumber(p));

  // Objeto do groupMetadata
  if (typeof p === "object" && p !== null) {
    if (p.id?.includes("@s.whatsapp.net")) return toJid(extractNumber(p.id));
    if (p.phoneNumber?.includes("@"))      return toJid(extractNumber(p.phoneNumber));
    if (p.id)                              return toJid(extractNumber(p.id));
    if (p.phoneNumber)                     return toJid(extractNumber(p.phoneNumber));
    if (p.lid)                             return getParticipantId(p); // @lid
  }
  return toJid(extractNumber(String(p)));
}

// ─── DETECTA SE GRUPO ESTÁ EM MODO LID ┣━━━━━━━━━━━━━━ \\
// Em grupos com modo LID ativado, ao menos um participante tem id/lid em @lid.
function grupoUsaLid(groupMeta) {
  if (!groupMeta?.participants) return false;
  return groupMeta.participants.some(p =>
    (p?.id && String(p.id).endsWith("@lid")) ||
    (p?.lid && String(p.lid).length > 0)
  );
}

// ─── JID CORRETO PARA AÇÕES (promote/demote/remove/add) ─ \\
// Baileys 7.x exige LID em grupos LID. Em grupos clássicos, exige @s.whatsapp.net.
// Recebe o objeto participante (do groupMetadata) e retorna o JID adequado.
function jidParaAcaoGrupo(participante, groupMeta) {
  if (!participante) return null;

  if (grupoUsaLid(groupMeta)) {
    // Modo LID: precisa do @lid
    if (typeof participante === "object") {
      if (participante.id && String(participante.id).endsWith("@lid")) return participante.id;
      if (participante.lid) {
        const lidNum = String(participante.lid).split("@")[0];
        return `${lidNum}@lid`;
      }
    }
  }

  // Modo clássico: usa @s.whatsapp.net
  if (typeof participante === "object") {
    if (participante.id?.includes("@s.whatsapp.net")) return participante.id;
    if (participante.phoneNumber?.includes("@s.whatsapp.net")) return participante.phoneNumber;
    if (participante.id)          return toJid(extractNumber(participante.id));
    if (participante.phoneNumber) return toJid(extractNumber(participante.phoneNumber));
  }
  return toJid(extractNumber(String(participante)));
}

// ─── ENCONTRAR PARTICIPANTE NO GRUPO ┣━━━━━━━━━━━━━━ \\
// Aceita número puro, JID @s.whatsapp.net ou @lid.
// Compara contra TODOS os campos disponíveis (id, phoneNumber, lid)
// para funcionar em grupos no modo LID do Baileys 7.x.
function encontrarParticipante(groupMeta, numOuJid) {
  if (!groupMeta?.participants) return null;
  const target = extractNumber(String(numOuJid));
  if (!target) return null;
  return groupMeta.participants.find(p => {
    if (extractNumber(p.id || "")          === target) return true;
    if (p.phoneNumber && extractNumber(p.phoneNumber) === target) return true;
    if (p.lid         && extractNumber(p.lid)         === target) return true;
    if (p.jid         && extractNumber(p.jid)         === target) return true;
    return false;
  }) || null;
}

// ─── NOME LEGÍVEL DO PARTICIPANTE ┣━━━━━━━━━━━━━━ \\
function nomeParticipante(p) {
  if (!p) return "?";
  if (typeof p === "string") return extractNumber(p);
  return extractNumber(getParticipantId(p));
}

// ════════════════════════════════════════════════════════
// FUNÇÕES DE GRUPO
// ════════════════════════════════════════════════════════

async function infoGrupo(conn, jid) {
  try {
    const m       = await conn.groupMetadata(jid);
    const parts   = m.participants || [];
    const admins  = parts.filter(p => p.admin);

    // criador (owner) — pode vir como m.owner (jid) ou ser inferido pelo superadmin
    const ownerJid =
      m.owner ||
      (parts.find(p => p.admin === "superadmin")?.id) ||
      null;

    // detecta se é LID e tenta obter o número real de telefone
    const isOwnerLid = ownerJid?.endsWith("@lid");
    const pOwnerRaw  = parts.find(p => p.id === ownerJid || p.lid === ownerJid);
    const realPhone  = pOwnerRaw?.phoneNumber?.replace(/\D/g, "") ||
                       pOwnerRaw?.phone?.replace(/\D/g, "")       ||
                       (!isOwnerLid ? nomeParticipante(ownerJid) : null);
    const ownerNum   = realPhone || null;
    const ownerJidS  = ownerNum ? `${ownerNum}@s.whatsapp.net` : null;

    // tenta resolver o nome do criador (wame/pushName/notify) — sem @mention
    let ownerNome = null;
    if (ownerJid) {
      const pOwner = pOwnerRaw || encontrarParticipante(m, ownerJid);
      const candidatos = [
        pOwner?.name, pOwner?.notify, pOwner?.verifiedName,
        pOwner?.pushName, pOwner?.displayName, pOwner?.shortName,
        pOwner?.subject, pOwner?.vname,
        pOwner?.contact?.name, pOwner?.contact?.notify,
        conn?.contacts?.[ownerJid]?.name,
        conn?.contacts?.[ownerJid]?.notify,
        conn?.contacts?.[ownerJidS]?.name,
        conn?.contacts?.[ownerJidS]?.notify,
      ].filter(v => typeof v === "string" && v.trim());
      ownerNome = candidatos[0]?.trim() || null;
    }

    // monta a linha do criador: nome + wa.me quando possível
    let ownerLinha;
    if (ownerNum) {
      const link = `wa.me/${ownerNum}`;
      ownerLinha = ownerNome ? `${ownerNome} — ${link}` : link;
    } else {
      ownerLinha = ownerNome || "_não disponível_";
    }

    // criação — formato: dd/mm/aaaa • HH:MM
    let criado = "—";
    if (m.creation) {
      const d = new Date(m.creation * 1000);
      const data = d.toLocaleDateString("pt-BR");
      const hora = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
      criado = `${data} • ${hora}`;
    }

    const linhas = [
      `╭━━━〔 📋 *INFO DO GRUPO* 〕━━━╮`,
      `┃`,
      `├› 🏷️ ${m.subject || "—"}`,
      `┃`,
      `├› 👑 *Criador:*`,
      `├› ➤ ${ownerLinha}`,
      `┃`,
      `├› 📅 *Criação:*`,
      `├› ➤ ${criado}`,
      `┃`,
      `├› 👥 *Participantes:*`,
      `├› ➤ ${parts.length}`,
      `┃`,
      `├› 🛡️ *Administradores:*`,
      `├› ➤ ${admins.length}`,
      `┃`,
      `╰┣━━━━━━━━━━━━━━╯`,
    ];

    return {
      ok: true,
      mentions: [],
      msg: linhas.join("\n"),
    };
  } catch (e) {
    return { ok: false, msg: `❌ Erro ao obter info do grupo: ${e.message}` };
  }
}

async function listarMembros(conn, jid) {
  try {
    const m     = await conn.groupMetadata(jid);
    const parts = m.participants || [];
    const lista = parts.map((p, i) => {
      const n   = nomeParticipante(p);
      const tag = p.admin === "superadmin" ? " 👑" : p.admin ? " ⭐" : "";
      return `${i+1}. @${n}${tag}`;
    }).join("\n");

    return {
      ok: true,
      mentions: parts.map(p => getParticipantId(p)),
      msg:
        `╭── 👥 *MEMBROS (${parts.length})* ──────╮\n\n` +
        `${lista}\n\n` +
        `╰┣━━━━━━━━━━━━━━╯`,
    };
  } catch (e) {
    return { ok: false, msg: `❌ Erro ao listar membros: ${e.message}` };
  }
}

async function abrirGrupo(conn, jid) {
  try {
    await conn.groupSettingUpdate(jid, "not_announcement");
    return { ok: true, msg: "╭── ✅ *GRUPO ABERTO*\n├› Todos podem enviar mensagens.\n╰┣━━━━━━━━━━━━━━" };
  } catch { return { ok: false, msg: "❌ Não consegui abrir o grupo. Sou admin?" }; }
}

async function fecharGrupo(conn, jid) {
  try {
    await conn.groupSettingUpdate(jid, "announcement");
    return { ok: true, msg: "╭── 🔒 *GRUPO FECHADO*\n├› Somente admins podem enviar.\n╰┣━━━━━━━━━━━━━━" };
  } catch { return { ok: false, msg: "❌ Não consegui fechar o grupo. Sou admin?" }; }
}

const mutarGrupo    = fecharGrupo;
const desmutarGrupo = abrirGrupo;

async function addMembro(conn, jid, numOuJid) {
  const n   = extractNumber(String(numOuJid));
  const jidAlvo = toJid(n);
  if (!n) return { ok: false, msg: "❌ Número inválido." };
  try {
    const res    = await conn.groupParticipantsUpdate(jid, [jidAlvo], "add");
    const status = String(res?.[0]?.status || "");
    if (status === "200") return { ok: true,  msg: `✅ @${n} adicionado!`,       mentions: [jidAlvo] };
    if (status === "403") return { ok: false, msg: `❌ @${n} bloqueou o convite.`, mentions: [jidAlvo] };
    if (status === "408") return { ok: false, msg: `❌ @${n} não está no WhatsApp.` };
    if (status === "409") return { ok: false, msg: `⚠️ @${n} já está no grupo.`, mentions: [jidAlvo] };
    return { ok: false, msg: `❌ Não foi possível adicionar @${n}. (${status})` };
  } catch { return { ok: false, msg: "❌ Erro ao adicionar. Sou admin?" }; }
}

// ─── Helper: tenta uma ação e, se falhar/silenciosa, retenta com JID alternativo
async function tentarAcaoGrupo(conn, jid, participante, numero, action, groupMeta) {
  const usaLid = grupoUsaLid(groupMeta);

  // Lista de candidatos a JID, em ordem de prioridade
  const candidatos = [];
  if (participante && typeof participante === "object") {
    if (usaLid) {
      // Modo LID: prioriza @lid
      if (participante.id?.endsWith("@lid")) candidatos.push(participante.id);
      if (participante.lid) {
        const ljid = `${String(participante.lid).split("@")[0]}@lid`;
        if (!candidatos.includes(ljid)) candidatos.push(ljid);
      }
      // Fallback: phoneNumber
      if (participante.phoneNumber?.includes("@s.whatsapp.net")) candidatos.push(participante.phoneNumber);
      if (participante.id?.includes("@s.whatsapp.net")) candidatos.push(participante.id);
    } else {
      // Modo clássico: prioriza @s.whatsapp.net
      if (participante.id?.includes("@s.whatsapp.net")) candidatos.push(participante.id);
      if (participante.phoneNumber?.includes("@s.whatsapp.net")) candidatos.push(participante.phoneNumber);
      if (participante.id?.endsWith("@lid")) candidatos.push(participante.id);
    }
  }
  // Último recurso: número puro como @s.whatsapp.net
  candidatos.push(toJid(numero));

  // Dedup mantendo a ordem
  const vistos = new Set();
  const fila = candidatos.filter(c => c && !vistos.has(c) && vistos.add(c));

  let ultimoErro = null;
  for (const candidato of fila) {
    try {
      const res = await conn.groupParticipantsUpdate(jid, [candidato], action);
      const status = String(res?.[0]?.status || "200");
      // 200 = ok; 403 = sem permissão; 404 = não está; 408 = não no WA; 409 = já está
      if (status === "200") return { ok: true, status, jidUsado: candidato };
      ultimoErro = new Error(`status ${status}`);
    } catch (e) {
      ultimoErro = e;
    }
  }
  return { ok: false, status: null, erro: ultimoErro };
}

async function banMembro(conn, jid, numOuJid, groupMeta) {
  const n       = extractNumber(String(numOuJid));
  const jidAlvo = toJid(n);
  if (!n) return { ok: false, msg: "❌ Ninguém identificado para remover." };

  // ── Proteção de dono: dono jamais é removido de grupo pelo bot ──
  if (isDono(n))
    return { ok: false, msg: `🛡️ @${n} é *dono* do bot — imune a remoção.`, mentions: [jidAlvo] };

  const participante = encontrarParticipante(groupMeta, n);

  if (participante && isGroupAdmin(groupMeta, n))
    return { ok: false, msg: `❌ @${n} é admin. Rebaixe primeiro.`, mentions: [jidAlvo] };

  const r = await tentarAcaoGrupo(conn, jid, participante, n, "remove", groupMeta);
  if (r.ok) return { ok: true, msg: `✅ @${n} removido.`, mentions: [jidAlvo] };
  return { ok: false, msg: `❌ Não consegui remover @${n}. ${r.erro?.message || "Sou admin?"}`, mentions: [jidAlvo] };
}

async function promoverMembro(conn, jid, numOuJid, groupMeta) {
  const n = extractNumber(String(numOuJid));
  if (!n) return { ok: false, msg: "❌ Ninguém identificado." };

  const participante = encontrarParticipante(groupMeta, n);
  if (!participante)
    return { ok: false, msg: `❌ @${n} não está neste grupo.`, mentions: [toJid(n)] };

  if (isGroupAdmin(groupMeta, n))
    return { ok: false, msg: `⚠️ @${n} já é admin.`, mentions: [toJid(n)] };

  const r = await tentarAcaoGrupo(conn, jid, participante, n, "promote", groupMeta);
  if (r.ok) return { ok: true, msg: `⬆️ @${n} promovido a admin!`, mentions: [toJid(n)] };
  return { ok: false, msg: `❌ Não consegui promover @${n}. ${r.erro?.message || "Sou admin?"}`, mentions: [toJid(n)] };
}

async function rebaixarMembro(conn, jid, numOuJid, groupMeta, opts = {}) {
  const n = extractNumber(String(numOuJid));
  if (!n) return { ok: false, msg: "❌ Ninguém identificado." };

  // ── Proteção de dono: ninguém pode rebaixar um dono à força.
  //    Exceção: o próprio dono pedindo pra si mesmo (!sermembro),
  //    liberado passando opts.permitirSelf = true.
  if (isDono(n) && !opts.permitirSelf)
    return { ok: false, msg: `🛡️ @${n} é *dono* do bot — imune a rebaixamento.`, mentions: [toJid(n)] };

  const participante = encontrarParticipante(groupMeta, n);
  if (!participante)
    return { ok: false, msg: `❌ @${n} não está neste grupo.`, mentions: [toJid(n)] };

  if (!isGroupAdmin(groupMeta, n))
    return { ok: false, msg: `⚠️ @${n} não é admin.`, mentions: [toJid(n)] };

  const r = await tentarAcaoGrupo(conn, jid, participante, n, "demote", groupMeta);
  if (r.ok) return { ok: true, msg: `⬇️ @${n} rebaixado de admin.`, mentions: [toJid(n)] };
  return { ok: false, msg: `❌ Não consegui rebaixar @${n}. ${r.erro?.message || "Sou admin?"}`, mentions: [toJid(n)] };
}

async function marcarTodos(conn, jid, texto = "📢 Atenção!") {
  try {
    const m        = await conn.groupMetadata(jid);
    const parts    = m.participants || [];
    const mentions = parts.map(p => getParticipantId(p));
    const lista    = parts.map(p => `@${nomeParticipante(p)}`).join(" ");
    return { ok: true, mentions, msg: `${texto}\n\n${lista}` };
  } catch { return { ok: false, msg: "❌ Erro ao marcar membros." }; }
}

async function linkGrupo(conn, jid) {
  try {
    const code = await conn.groupInviteCode(jid);
    return { ok: true, msg: `🔗 *Link do grupo:*\nhttps://chat.whatsapp.com/${code}` };
  } catch { return { ok: false, msg: "❌ Não consegui o link. Sou admin?" }; }
}

async function revogarLink(conn, jid) {
  try {
    await conn.groupRevokeInvite(jid);
    const code = await conn.groupInviteCode(jid);
    return { ok: true, msg: `✅ Link revogado!\nNovo: https://chat.whatsapp.com/${code}` };
  } catch { return { ok: false, msg: "❌ Não consegui revogar. Sou admin?" }; }
}

async function setNomeGrupo(conn, jid, novoNome) {
  if (!novoNome?.trim()) return { ok: false, msg: "❌ Informe o novo nome." };
  try {
    await conn.groupUpdateSubject(jid, novoNome.trim());
    return { ok: true, msg: `✅ Nome alterado para: *${novoNome.trim()}*` };
  } catch { return { ok: false, msg: "❌ Não consegui alterar o nome. Sou admin?" }; }
}

async function setDescGrupo(conn, jid, novaDesc) {
  if (!novaDesc?.trim()) return { ok: false, msg: "❌ Informe a nova descrição." };
  try {
    await conn.groupUpdateDescription(jid, novaDesc.trim());
    return { ok: true, msg: "✅ Descrição atualizada!" };
  } catch { return { ok: false, msg: "❌ Não consegui alterar a descrição. Sou admin?" }; }
}

async function setEditarInfo(conn, jid, somenteAdmins) {
  // somenteAdmins=true => só admins editam nome/desc/foto ('locked')
  // somenteAdmins=false => todos editam ('unlocked')
  try {
    await conn.groupSettingUpdate(jid, somenteAdmins ? "locked" : "unlocked");
    return {
      ok: true,
      msg: somenteAdmins
        ? "🔒 Agora *somente admins* podem editar nome, descrição e foto do grupo."
        : "🔓 Agora *todos os membros* podem editar nome, descrição e foto do grupo.",
    };
  } catch { return { ok: false, msg: "❌ Não consegui alterar. Sou admin?" }; }
}

async function setAddMembros(conn, jid, somenteAdmins) {
  // somenteAdmins=true  => só admins adicionam ('admin_add')
  // somenteAdmins=false => todos adicionam ('all_member_add')
  try {
    await conn.groupMemberAddMode(jid, somenteAdmins ? "admin_add" : "all_member_add");
    return {
      ok: true,
      msg: somenteAdmins
        ? "🔒 Agora *somente admins* podem adicionar novos membros."
        : "🔓 Agora *todos os membros* podem adicionar novos membros.",
    };
  } catch (e) {
    // fallback alguns garfos do Baileys usam groupSettingUpdate
    try {
      await conn.groupSettingUpdate(jid, somenteAdmins ? "admin_add" : "all_member_add");
      return {
        ok: true,
        msg: somenteAdmins
          ? "🔒 Agora *somente admins* podem adicionar novos membros."
          : "🔓 Agora *todos os membros* podem adicionar novos membros.",
      };
    } catch { return { ok: false, msg: `❌ Não consegui alterar. ${e.message || "Sou admin?"}` }; }
  }
}
async function apagarMensagem(conn, jid, quotedId, quotedParticipant) {
  if (!quotedId) return { ok: false, msg: "❌ Cite a mensagem que deseja apagar." };
  try {
    await conn.sendMessage(jid, {
      delete: { remoteJid: jid, id: quotedId, participant: quotedParticipant, fromMe: false },
    });
    return { ok: true, msg: null };
  } catch { return { ok: false, msg: "❌ Não consegui apagar. Sou admin?" }; }
}

async function sairGrupo(conn, jid) {
  try {
    await conn.sendMessage(jid, { text: "🩷 Saindo do grupo... Até mais! 👋" });
    await conn.groupLeave(jid);
    return { ok: true };
  } catch { return { ok: false, msg: "❌ Não consegui sair." }; }
}

export { resolverJidParticipante, jidParaAcaoGrupo, grupoUsaLid, encontrarParticipante, nomeParticipante, infoGrupo, listarMembros, abrirGrupo, fecharGrupo, mutarGrupo, desmutarGrupo, addMembro, banMembro, promoverMembro, rebaixarMembro, marcarTodos, linkGrupo, revogarLink, setNomeGrupo, setDescGrupo, setEditarInfo, setAddMembros, apagarMensagem, sairGrupo };
