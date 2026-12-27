import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { addAtividadeMsg, getAtividadeUsuario } from "../../banco/db.js";
import { toJid } from "../../ferramentas/utils.js";

// addmsg @ qntd → soma qntd às msgs já existentes

export default {
  nome: "addmsg",
  soGrupo: true,
  executar: async (ctx) => {
    const alvo = ctx.getAlvo(ctx.args);
    const segundo = (ctx.args || []).slice(-1)[0];
    const qtd = parseInt(segundo, 10);

    if (!alvo || !qtd || qtd < 1) {
      return ctx.reply(__rmd_wrap(
        `╭── ➕ *ADDMSG* ┣━━━━━━━━━━━━━━╮\n` +
        `├› Uso: ${ctx.prefixo}addmsg @pessoa qntd\n` +
        `├› Adiciona msgs ao total atual da pessoa.\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    const antes = getAtividadeUsuario(ctx.jid, alvo.numero).msg || 0;
    addAtividadeMsg(ctx.jid, alvo.numero, qtd);
    const depois = getAtividadeUsuario(ctx.jid, alvo.numero).msg || 0;

    await ctx.conn.sendMessage(ctx.jid, {
      text:
        `╭── ➕ *MSGS ADICIONADAS* ┣━━━━━━━━━━━━━━╮\n` +
        `├› 👤 @${alvo.numero}\n` +
        `├› 📈 ${antes} → ${depois}\n` +
        `├› 🔺 +${qtd}\n` +
        `╰┣━━━━━━━━━━━━━━╯`,
      mentions: [toJid(alvo.numero)],
    }, { quoted: ctx.msg });
  },
};
