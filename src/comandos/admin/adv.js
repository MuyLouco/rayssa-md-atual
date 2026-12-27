import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { addWarn, getConfig, clearWarns } from "../../banco/db.js";
import { banMembro } from "../../ferramentas/grupo.js";
import { isDono } from "../../ferramentas/permissoes.js";





export default {
  nome: "adv",
  aliases: ["advertencia", "advertir", "avisar"],
  soGrupo: true,
  precisaBotAdmin: true,

  executar: async (ctx) => {
    const alvo = ctx.getAlvo(ctx.args);
    if (!alvo)
      return ctx.reply(__rmd_wrap("🩷 Cite ou mencione o membro para dar advertência."));
    if (alvo.numero === ctx.autorNumber)
      return ctx.reply(__rmd_wrap("🩷 Você não pode se dar uma advertência."));
    if (alvo.numero === ctx.botNumber)
      return ctx.reply(__rmd_wrap("🩷 Não posso me dar uma advertência."));
    if (isDono(alvo.numero))
      return ctx.reply(__rmd_wrap("🛡️ Não posso advertir o *dono* do bot."));

    const motivo = ctx.args.join(" ") || "Sem motivo informado";
    const total  = addWarn(alvo.numero, ctx.jid, motivo);
    const max    = parseInt(getConfig("warn_max", "3"));

    if (total >= max) {
      await banMembro(ctx.conn, ctx.jid, alvo.numero, ctx.groupMeta).catch(() => {});
      clearWarns(alvo.numero, ctx.jid);
      return ctx.conn.sendMessage(
        ctx.jid,
        {
          text:
            `╭── 🚫 *ADV FINAL* ┣━━━━━━━━━━━━━━╮\n` +
            `├› 👤 @${alvo.numero} _(${alvo.nome})_\n` +
            `├› ❌ *${max}/${max} advertências* — removido!\n` +
            `├› 📝 ${motivo}\n` +
            `╰┣━━━━━━━━━━━━━━╯`,
          mentions: alvo.mention,
        },
        { quoted: ctx.msg }
      );
    }

    await ctx.conn.sendMessage(
      ctx.jid,
      {
        text:
          `╭── ⚠️ *ADVERTÊNCIA* ┣━━━━━━━━━━━━━━╮\n` +
          `├› 👤 @${alvo.numero} _(${alvo.nome})_\n` +
          `├› 🔢 *${total}/${max} advertências*\n` +
          `├› 📝 ${motivo}\n` +
          `╰┣━━━━━━━━━━━━━━╯`,
        mentions: alvo.mention,
      },
      { quoted: ctx.msg }
    );
  },
};
