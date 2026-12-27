import { wrapReply as __rmd_wrap } from "../nucleo/ui_visual.js";
import { isMutedUser } from "../banco/db.js";
import { extractNumber } from "../ferramentas/utils.js";
import { logger } from "../ferramentas/logger.js";


// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — filtros/mute.js                         \\
//   Apaga msgs de quem foi mutado (compatível LID).       \\
// ════════════════════════════════════════════════════════ \\





const _muteAvisoBotAdm = new Map(); // jid grupo -> ts

async function checkMutePessoa(ctx) {
  if (!ctx.eGrupo) return false;
  if (ctx.eDono || ctx.eAdminBot) return false;

  const candidatos = new Set([
    ctx.autorNumber,
    extractNumber(ctx.autorJid),
    extractNumber(ctx.autorRealJid),
    extractNumber(ctx.senderAlt),
  ].filter(Boolean));

  let mutado = false;
  for (const n of candidatos) {
    if (isMutedUser(ctx.jid, n)) { mutado = true; break; }
  }
  if (!mutado) return false;

  if (!ctx.eBotAdmin) {
    const agora = Date.now();
    if (agora - (_muteAvisoBotAdm.get(ctx.jid) || 0) > 5 * 60_000) {
      _muteAvisoBotAdm.set(ctx.jid, agora);
      ctx.reply(__rmd_wrap("🩷 *Mute:* não consigo apagar a mensagem porque não sou administrador do grupo.")).catch(() => {});
    }
    return true;
  }

  try {
    await ctx.conn.sendMessage(ctx.jid, {
      delete: {
        remoteJid:   ctx.jid,
        fromMe:      false,
        id:          ctx.msg.key.id,
        participant: ctx.msg.key.participant || ctx.autorJid,
      },
    });
  } catch (e) {
    logger.error(`[MUTE] falha ao apagar de ${ctx.autorNumber}: ${e.message}`);
  }
  return true;
}

export { checkMutePessoa };
