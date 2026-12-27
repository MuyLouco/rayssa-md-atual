import { getGroupConfig, setGroupConfig, addWarn, clearWarns, getConfig } from "../banco/db.js";
import { isDono } from "../ferramentas/permissoes.js";
import { encontrarParticipante } from "../ferramentas/grupo.js";
import { extractNumber } from "../ferramentas/utils.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — filtros/antistatus.js                   \\
//                                                          \\
//   Anti-Status de Grupo: apaga automaticamente qualquer   \\
//   groupStatusMessageV2 / groupStatusMessage enviado      \\
//   dentro de grupos onde o recurso está ativo.            \\
//                                                          \\
//   Baseado no sistema de Josué </> & M4rzzdnz             \\
//   Adaptado para a Rayssa MD                              \\
//                                                          \\
//   IMPORTANTE: usa o raw message SEM unwrap para detectar \\
//   groupStatusMessageV2 corretamente — o unwrapMessage    \\
//   do utils.js desfaz o envelope e perde o tipo externo. \\
// ════════════════════════════════════════════════════════ \\

// ─── Helpers DB ┣━━━━━━━━━━━━━━
const KEY = "anti_status_grupo";

function getAntiStatus(groupJid) {
  const raw = String(getGroupConfig(groupJid, KEY, "off") || "off").toLowerCase();
  if (raw === "on") return "ban"; // migração do formato antigo
  if (["off","adv","ban"].includes(raw)) return raw;
  return "off";
}

function setAntiStatus(groupJid, mode) {
  const m = mode === true ? "ban" : mode === false ? "off" : String(mode || "off").toLowerCase();
  setGroupConfig(groupJid, KEY, ["off","adv","ban"].includes(m) ? m : "off");
}


function numeroRealDoParticipante(groupMeta, jid) {
  const p=encontrarParticipante(groupMeta,jid);
  if(p?.phoneNumber) return extractNumber(p.phoneNumber);
  if(p?.id && String(p.id).includes("@s.whatsapp.net")) return extractNumber(p.id);
  if(p?.jid && String(p.jid).includes("@s.whatsapp.net")) return extractNumber(p.jid);
  return extractNumber(jid);
}

// ─── Cache global de status rastreados (para !delstts e reações) ────
// Resetado ao reiniciar o bot — aceitável.
if (!global.escutaAtivaStatus) {
  global.escutaAtivaStatus = [];
}

const MAX_TRACK = 500;

function rastrearStatus({ id, autor, grupo, fromMe = false }) {
  if (!id || !grupo) return;
  if (global.escutaAtivaStatus.some(x => x.id === id)) return;
  global.escutaAtivaStatus.push({ id, autor, grupo, ts: Date.now(), fromMe: !!fromMe });
  if (global.escutaAtivaStatus.length > MAX_TRACK) {
    global.escutaAtivaStatus.splice(0, 100);
  }
}

// ─── Detecção de status (sem unwrap) ─────────────────────────────────
// SÓ considera status quando o TOPO do envelope é groupStatusMessage(V2).
// Não usa JSON.stringify(raw) porque isso matcharia respostas/citações a
// status (contextInfo.quotedMessage carrega isGroupStatus:true) e faria
// o bot apagar/banir quem só RESPONDEU a um status.
function detectarStatus(mek) {
  const raw = mek?.message || {};
  const rawType = Object.keys(raw)[0] || "";
  if (rawType === "groupStatusMessageV2" || rawType === "groupStatusMessage") return true;
  // Alguns envelopes vêm envolvidos em messageContextInfo/ephemeralMessage —
  // aceita só se o campo estiver presente NO topo do envelope, nunca dentro
  // de quotedMessage.
  if (raw.groupStatusMessageV2 || raw.groupStatusMessage) return true;
  return false;
}

function detectarContextoStatus(content, msgType) {
  const context =
    content?.[msgType]?.contextInfo ||
    content?.extendedTextMessage?.contextInfo;

  if (!context?.stanzaId) return null;

  const ehStatus =
    context.quotedMessage?.groupStatusMessageV2 ||
    context.quotedMessage?.groupStatusMessage   ||
    context.groupStatusMentionMessage            ||
    context.isGroupStatus                        ||
    (
      context.quotedMessage &&
      JSON.stringify(context.quotedMessage).includes('"isGroupStatus":true')
    );

  return ehStatus ? context : null;
}

// ─── Filtro principal ┣━━━━━━━━━━━━━━
async function checkAntiStatus(ctx) {
  if (!ctx.eGrupo) return false;

  const conn      = ctx.conn;
  const chatId    = ctx.jid;
  const mek       = ctx.msg;

  // Usa raw message SEM unwrap para detectar o tipo externo
  const rawContent = mek?.message || {};
  const rawType    = Object.keys(rawContent)[0] || "";

  // Para contextInfo (citações), usa o raw também
  const statusId    = mek?.key?.id;
  const autorStatus = mek?.key?.participant || mek?.key?.remoteJid;

  // ── 1) Detecção passiva — sempre rastreia, independente de estar ON ──
  const ehStatusDireto = detectarStatus(mek);

  if (ehStatusDireto && statusId) {
    rastrearStatus({
      id:     statusId,
      autor:  autorStatus,
      grupo:  chatId,
      fromMe: !!mek?.key?.fromMe,
    });
  }

  // A partir daqui só age se antistatus estiver em ADV ou BAN.
  const mode = getAntiStatus(chatId);
  if (mode === "off") return false;

  // Nunca age contra o próprio bot
  const botJid = (conn.user?.id  || "").split(":")[0].split("@")[0];
  const botLid = (conn.user?.lid || "").split(":")[0].split("@")[0];

  // ── 2) Status direto ─────────────────────────────────────────────
  if (ehStatusDireto) {
    let groupMeta=null;
    try { groupMeta=await conn.groupMetadata(chatId); } catch {}
    const senderNumRaw = extractNumber(autorStatus);
    const senderNum = numeroRealDoParticipante(groupMeta, autorStatus);
    const isBot     = mek.key.fromMe || senderNumRaw === botJid || senderNumRaw === botLid || senderNum === botJid || senderNum === botLid;

    // Bot só apaga o próprio — nunca bane
    if (isBot) return false;

    // Dono nunca sofre consequência — nem apagamos o status dele
    if (isDono(senderNum)) return false;

    // Apaga
    const deletePayload = {
      remoteJid:   chatId,
      fromMe:      false,
      id:          statusId,
      participant: autorStatus,
    };
    await conn.sendMessage(chatId, { delete: deletePayload }).catch(() => {});

    if (autorStatus) {
      if (mode === "adv") {
        const total = addWarn(senderNum, chatId, "Anti-status: status de grupo");
        const max = parseInt(getConfig("warn_max", "3")) || 3;

        if (total >= max) {
          try { await conn.groupParticipantsUpdate(chatId, [autorStatus], "remove"); } catch {}
          clearWarns(senderNum, chatId);
          await conn.sendMessage(chatId, {
            text:
              `╭── 🚫 *ANTI-STATUS* ──╮\n` +
              `├› @${senderNum} atingiu ${max}/${max} advertências.\n` +
              `├› ❌ Removido do grupo.\n` +
              `╰┣━━━━━━━━━━━━━━╯`,
            mentions: [autorStatus],
          }).catch(() => {});
        } else {
          await conn.sendMessage(chatId, {
            text:
              `╭── ⚠️ *ANTI-STATUS* ──╮\n` +
              `├› @${senderNum}\n` +
              `├› Advertência: ${total}/${max}\n` +
              `├› 📝 Status de grupo bloqueado.\n` +
              `╰┣━━━━━━━━━━━━━━╯`,
            mentions: [autorStatus],
          }).catch(() => {});
        }
      } else {
        try { await conn.groupParticipantsUpdate(chatId, [autorStatus], "remove"); } catch {}
      }
    }

    return true;
  }

  // ── 3) Mensagem que CITA um status ───────────────────────────────
  // DESATIVADO: não apaga nem bane respostas a status.
  // Se quiser agir, use !delstts manualmente.

  return false;

  // ── 4) Reação em status rastreado ────────────────────────────────
  // DESATIVADO: não age contra reações em status.
}

// ─── !delstts — apaga todos os status rastreados do grupo ───────────
async function delAllTrackedStatus(conn, groupJid) {
  const itens = global.escutaAtivaStatus.filter(x => x.grupo === groupJid);
  let apagados = 0;

  for (const item of itens) {
    const payload = {
      remoteJid: groupJid,
      fromMe:    !!item.fromMe,
      id:        item.id,
    };
    if (!item.fromMe) payload.participant = item.autor;

    try {
      await conn.sendMessage(groupJid, { delete: payload });
      apagados++;
    } catch { /* ignora */ }
  }

  global.escutaAtivaStatus = global.escutaAtivaStatus.filter(x => x.grupo !== groupJid);
  return { total: itens.length, apagados };
}

export { checkAntiStatus, getAntiStatus, setAntiStatus, delAllTrackedStatus, rastrearStatus };
