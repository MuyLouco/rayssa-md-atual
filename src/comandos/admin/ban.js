import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { banMembro } from "../../ferramentas/grupo.js";
import { clearWarns } from "../../banco/db.js";




export default {
  nome: "ban", aliases: ["remover", "chutar", "kick"], soGrupo: true, precisaBotAdmin: true,
  executar: async (ctx) => {
    const alvo = ctx.getAlvo(ctx.args);
    if (!alvo) return ctx.reply(__rmd_wrap("🩷 Cite ou mencione o membro para remover."));
    if (alvo.numero === ctx.autorNumber) return ctx.reply(__rmd_wrap("🩷 Você não pode se remover."));
    const r = await banMembro(ctx.conn, ctx.jid, alvo.numero, ctx.groupMeta);
    clearWarns(alvo.numero, ctx.jid);
    await ctx.conn.sendMessage(ctx.jid, {
      text: `🩷 ${r.msg}`, mentions: r.mentions || [],
    }, { quoted: ctx.msg });
  },
};
