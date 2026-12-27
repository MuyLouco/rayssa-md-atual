import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";

// ════════════════════════════════════════════════════════ \\
//   !desfixar — remove a fixação da mensagem citada (type: 2) \\
// ════════════════════════════════════════════════════════ \\

export default {
  nome: "desfixar",
  aliases: ["unpin", "desfix"],
  soGrupo: true,
  precisaBotAdmin: true,
  executar: async (ctx) => {
    if (!ctx.eAdminBot && !ctx.eAdminGrupo && !ctx.eDono)
      return ctx.reply(__rmd_wrap("🛡️ Este comando é exclusivo para administradores."));

    if (!ctx.temCitacao || !ctx.quotedId)
      return ctx.reply(__rmd_wrap("_Marque a mensagem que deseja desfixar._"));

    try {
      const alvoKey = {
        remoteJid:   ctx.jid,
        fromMe:      ctx.quotedEhDoBot === true,
        id:          ctx.quotedId,
        participant: ctx.quotedParticipant || undefined,
      };

      await ctx.conn.sendMessage(ctx.jid, {
        pin: alvoKey,
        type: 2,
      });

      return ctx.reply(__rmd_wrap("📌 *Mensagem desfixada.*"));
    } catch (e) {
      console.error("[ERRO DESFIXAR]", e);
      return ctx.reply(__rmd_wrap("_Erro ao tentar desfixar a mensagem._"));
    }
  },
};
