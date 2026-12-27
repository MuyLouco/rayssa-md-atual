import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";

// ════════════════════════════════════════════════════════ \\
//   !fixar — fixa a mensagem citada (type: 1)               \\
// ════════════════════════════════════════════════════════ \\

export default {
  nome: "fixar",
  aliases: ["fix"],
  soGrupo: true,
  precisaBotAdmin: true,
  executar: async (ctx) => {
    if (!ctx.eAdminBot && !ctx.eAdminGrupo && !ctx.eDono)
      return ctx.reply(__rmd_wrap("🛡️ Este comando é exclusivo para administradores."));

    if (!ctx.temCitacao || !ctx.quotedId)
      return ctx.reply(__rmd_wrap("_Marque a mensagem que deseja fixar._"));

    try {
      const alvoKey = ctx.msg?.message?.extendedTextMessage?.contextInfo?.stanzaId
        ? {
            remoteJid: ctx.jid,
            fromMe:    ctx.quotedEhDoBot === true,
            id:        ctx.quotedId,
            participant: ctx.quotedParticipant || undefined,
          }
        : {
            remoteJid: ctx.jid,
            fromMe:    ctx.quotedEhDoBot === true,
            id:        ctx.quotedId,
            participant: ctx.quotedParticipant || undefined,
          };

      await ctx.conn.sendMessage(ctx.jid, {
        pin: alvoKey,
        type: 1,
      });

      return ctx.reply(__rmd_wrap("📌 *Mensagem fixada.*"));
    } catch (e) {
      console.error("[ERRO FIXAR]", e);
      return ctx.reply(__rmd_wrap("_Erro ao tentar fixar a mensagem._"));
    }
  },
};
