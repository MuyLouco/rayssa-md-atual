import { wrapReply as __rmd_wrap } from "../nucleo/ui_visual.js";
import { getGroupConfig, setGroupConfig } from "../banco/db.js";


// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — filtros/antistatusmencao.js             \\
//   Anti-Menção de Status: bloqueia mensagens do tipo      \\
//   groupStatusMentionMessage (quando alguém menciona      \\
//   o grupo nos próprios stories/status)                   \\
//                                                          \\
//   Ativação por grupo: !antistatusmencao on/off           \\
//   Dono pode ativar/desativar globalmente também          \\
// ════════════════════════════════════════════════════════ \\



// ─── Helpers DB ┣━━━━━━━━━━━━━━
const KEY = "anti_status_mencao";

function getAntiStatusMencao(groupJid) {
  return getGroupConfig(groupJid, KEY, "off") === "on";
}

function setAntiStatusMencao(groupJid, on) {
  setGroupConfig(groupJid, KEY, on ? "on" : "off");
}

// ─── Filtro principal ┣━━━━━━━━━━━━━━
// Retorna true se interceptou (parar pipeline)
async function checkAntiStatusMencao(ctx) {
  if (!ctx.eGrupo) return false;
  if (!getAntiStatusMencao(ctx.jid)) return false;

  // Detecta mensagem do tipo groupStatusMentionMessage
  const msg = ctx.msg?.message || {};
  if (!msg.groupStatusMentionMessage) return false;

  // Dono do bot nunca é punido
  if (ctx.eDono) {
    await ctx.reply(__rmd_wrap(
      "🩷 Menção de status bloqueada aqui, mas você é meu dono — não vou te punir 😄"
    )).catch(() => {});
    return true;
  }

  // Admin do grupo só avisa, não remove
  if (ctx.eAdminGrupo) {
    await ctx.reply(__rmd_wrap(
      "⚠️ Mencionar este grupo nos status é proibido aqui. Como você é admin, não vou te punir — mas evita 😬"
    )).catch(() => {});
    return true;
  }

  // Membro comum: avisa + remove + apaga a mensagem
  try {
    await ctx.conn.sendMessage(
      ctx.jid,
      {
        text: `❌ @${ctx.autorNumber} mencionar o grupo nos status é *proibido* aqui. Tchau! 🩷`,
        mentions: [ctx.autorJid || `${ctx.autorNumber}@s.whatsapp.net`],
      },
      { quoted: ctx.msg }
    );
  } catch { /* ignora */ }

  // Remove o membro
  try {
    await ctx.conn.groupParticipantsUpdate(
      ctx.jid,
      [ctx.autorJid || `${ctx.autorNumber}@s.whatsapp.net`],
      "remove"
    );
  } catch { /* ignora se não for admin */ }

  // Apaga a mensagem
  setTimeout(() => {
    ctx.conn.sendMessage(ctx.jid, {
      delete: {
        remoteJid: ctx.jid,
        fromMe: false,
        id: ctx.msg?.key?.id,
        participant: ctx.autorJid || `${ctx.autorNumber}@s.whatsapp.net`,
      },
    }).catch(() => {});
  }, 1500);

  return true;
}

export { checkAntiStatusMencao, getAntiStatusMencao, setAntiStatusMencao };
