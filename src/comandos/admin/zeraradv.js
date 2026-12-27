import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { clearWarns } from "../../banco/db.js";




export default {
  nome: "zeraradv",
  aliases: ["resetadv", "limparadv", "zeraradvs"],
  soGrupo: true,

  executar: async (ctx) => {
    const alvo = ctx.getAlvo(ctx.args);
    if (!alvo)
      return ctx.reply(__rmd_wrap("🩷 Cite ou mencione o membro para zerar as advertências."));

    clearWarns(alvo.numero, ctx.jid);

    await ctx.conn.sendMessage(
      ctx.jid,
      {
        text: `🩷 Advertências de @${alvo.numero} _(${alvo.nome})_ foram zeradas. ✅`,
        mentions: alvo.mention,
      },
      { quoted: ctx.msg }
    );
  },
};
