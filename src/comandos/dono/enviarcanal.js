import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { getCanalRayssaJid, CANAL_RAYSSA_INVITE } from "../../config/canais.js";
import { logger } from "../../ferramentas/logger.js";

// ════════════════════════════════════════════════════════ \\
//   !enviarcanal — encaminha a msg citada pro canal oficial \\
//   Aliases: mandacanal, mandarcanal, mndcanal, envcanal    \\
// ════════════════════════════════════════════════════════ \\

export default {
  nome: "enviarcanal",
  aliases: ["mandacanal", "mandarcanal", "mndcanal", "envcanal"],
  executar: async (ctx) => {
    if (!ctx.eDono && !ctx.eAdminBot)
      return ctx.reply(__rmd_wrap("🩷 Apenas o *dono* (ou admin do bot) pode usar este comando."));

    const p = ctx.prefixo;
    if (!ctx.temCitacao || !ctx.quotedMsg) {
      return ctx.reply(__rmd_wrap(
        `╭── 📡 *ENVIAR P/ CANAL* ┣━━━━━━━━╮\n` +
        `├› Marque uma mensagem (qualquer\n` +
        `├› formato) e use *${p}enviarcanal*\n` +
        `├› para postá-la no canal oficial.\n` +
        `┃\n` +
        `├› 🔗 ${CANAL_RAYSSA_INVITE}\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    let canalJid = null;
    try { canalJid = await getCanalRayssaJid(ctx.conn); } catch {}
    if (!canalJid) {
      return ctx.reply(__rmd_wrap(
        `🩷 Não consegui localizar o JID do canal. ` +
        `Inscreva o bot no canal:\n${CANAL_RAYSSA_INVITE}`
      ));
    }

    try {
      // Encaminhamento direto via Baileys: { forward: msg }
      await ctx.conn.sendMessage(canalJid, { forward: { key: ctx.quotedKey || { remoteJid: ctx.jid, id: ctx.quotedId }, message: ctx.quotedMsg } });
      return ctx.reply(__rmd_wrap(`🩷 Mensagem enviada pro canal. ✅`));
    } catch (e) {
      logger.warn(`[ENVIARCANAL] forward falhou (${e.message}) — tentando relay manual`);
      // Fallback: reenvia conteúdo bruto
      try {
        await ctx.conn.relayMessage(canalJid, ctx.quotedMsg, {});
        return ctx.reply(__rmd_wrap(`🩷 Mensagem enviada pro canal. ✅`));
      } catch (e2) {
        return ctx.reply(__rmd_wrap(`🩷 Falha ao enviar pro canal: ${e2.message}`));
      }
    }
  },
};
