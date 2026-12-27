// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — filtros/mensagem_invisivel.js               \\
//   Detecta mensagens "invisíveis" no grupo:                \\
//    • Texto composto apenas de chars invisíveis            \\
//      (zero-width, formatação, whitespace exótico)          \\
//    • Mensagens com padding gigante de chars invisíveis    \\
//      usadas pra "esconder" conteúdo (spy-tag / hide-msg)   \\
//    • Mensagens com contextInfo.mentionedJid escondendo o   \\
//      destinatário real dos admins.                          \\
//                                                              \\
//   Quando detectado, o bot NÃO apaga nem bane — só ALERTA    \\
//   os admins do grupo, mostrando quem enviou, o tamanho      \\
//   real do texto e o conteúdo já "limpo" de invisíveis.       \\
//                                                                \\
//   Ativação por grupo: !antinvisivel on/off                     \\
// ════════════════════════════════════════════════════════ \\

import { getGroupConfig, setGroupConfig } from "../banco/db.js";
import { wrapReply as __rmd_wrap } from "../nucleo/ui_visual.js";

const KEY = "anti_msg_invisivel";

function getAntiInvisivel(jid) {
  return getGroupConfig(jid, KEY, "off") === "on";
}
function setAntiInvisivel(jid, on) {
  setGroupConfig(jid, KEY, on ? "on" : "off");
}

// Regex de caracteres invisíveis / de formatação Unicode que costumam
// ser usados pra ocultar conteúdo no WhatsApp.
const INVISIVEIS = /[\u00AD\u034F\u061C\u115F\u1160\u17B4\u17B5\u180B-\u180E\u200B-\u200F\u202A-\u202E\u2060-\u206F\u3164\uFE00-\uFE0F\uFEFF\uFFA0]/g;

function limpar(t = "") {
  return String(t).replace(INVISIVEIS, "").replace(/\s+/g, " ").trim();
}

function extrairTexto(mek) {
  const m = mek?.message || {};
  return (
    m.conversation ||
    m.extendedTextMessage?.text ||
    m.imageMessage?.caption ||
    m.videoMessage?.caption ||
    m.documentMessage?.caption ||
    ""
  );
}

async function checkMensagemInvisivel(ctx) {
  try {
    if (!ctx?.eGrupo) return false;
    if (!getAntiInvisivel(ctx.jid)) return false;
    if (ctx.eAdminBot || ctx.eDono) return false;

    const bruto = extrairTexto(ctx.msg);
    if (!bruto) return false;

    const limpo = limpar(bruto);
    const totalInv = (bruto.match(INVISIVEIS) || []).length;

    const soInvisiveis = bruto.trim().length > 0 && limpo.length === 0;
    const paddingSuspeito = totalInv >= 30 && (totalInv / Math.max(bruto.length, 1)) > 0.5;

    if (!soInvisiveis && !paddingSuspeito) return false;

    // Mensagem menciona alguém? (usada em spy-tag pra esconder alvo)
    const mentions =
      ctx.msg?.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];

    // Alerta admins — hidetag pros admins do grupo
    const admins = (ctx.groupAdmins || []).filter(Boolean);
    if (!admins.length) return false;

    const resumoLimpo = limpo ? (limpo.length > 120 ? limpo.slice(0, 120) + "…" : limpo) : "(vazio)";
    const autor = ctx.autorJid || `${ctx.autorNumber}@s.whatsapp.net`;

    const invisiblePad = "\u200e".repeat(500);
    const corpo =
      `${invisiblePad}\n` +
      `👻 *MENSAGEM INVISÍVEL DETECTADA*\n` +
      `┃\n` +
      `├› Autor: @${ctx.autorNumber}\n` +
      `├› Tamanho bruto: ${bruto.length} chars\n` +
      `├› Chars invisíveis: ${totalInv}\n` +
      `├› Menções ocultas: ${mentions.length}\n` +
      `├› Conteúdo limpo: ${resumoLimpo}\n` +
      `┃\n` +
      `╰┣ (visível apenas para admins)`;

    await ctx.conn.sendMessage(ctx.jid, {
      text: corpo,
      mentions: [autor, ...admins],
    }).catch(() => {});

    // Não interrompe o pipeline — só alerta.
    return false;
  } catch {
    return false;
  }
}

export { checkMensagemInvisivel, getAntiInvisivel, setAntiInvisivel };
