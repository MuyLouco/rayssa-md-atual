import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { muteUser, isMutedUser } from "../../banco/db.js";
import { toJid } from "../../ferramentas/utils.js";
import { isDono } from "../../ferramentas/permissoes.js";


// Muta uma PESSOA: o bot apaga qualquer msg que ela mandar no grupo.
// Adm/dono podem usar. Marcar (@) ou responder a msg dela.




export default {
  nome: "mutar",
  aliases: ["silenciar", "mute"],
  soGrupo: true,
  precisaBotAdmin: true,
  executar: async (ctx) => {
    const alvo = ctx.getAlvo(ctx.args);
    if (!alvo)
      return ctx.reply(__rmd_wrap(
        `╭── 🔇 *MUTAR* ┣━━━━━━━━━━━━━━╮\n` +
        `├› Marque com @ ou responda\n` +
        `├› uma mensagem da pessoa.\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));

    if (isDono(alvo.numero))
      return ctx.reply(__rmd_wrap("🛡️ Não posso mutar o *dono* do bot."));

    if (isMutedUser(ctx.jid, alvo.numero))
      return ctx.reply(__rmd_wrap(`🩷 @${alvo.numero} já está mutado.`));

    muteUser(ctx.jid, alvo.numero);

    await ctx.conn.sendMessage(ctx.jid, {
      text:
        `╭── 🔇 *MUTADO* ┣━━━━━━━━━━━━━━╮\n` +
        `├› 👤 @${alvo.numero}\n` +
        `├› ❌ As msgs dele(a) serão apagadas.\n` +
        `├› Use ${ctx.prefixo}desmutar pra reverter.\n` +
        `╰┣━━━━━━━━━━━━━━╯`,
      mentions: [toJid(alvo.numero)],
    }, { quoted: ctx.msg });
  },
};
