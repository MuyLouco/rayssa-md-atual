import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { setAtividadeMsg, getAtividadeUsuario } from "../../banco/db.js";
import { toJid } from "../../ferramentas/utils.js";

// setmsg @ qntd → seta msgs (sobrescreve)

export default {
  nome: "setmsg",
  soGrupo: true,
  executar: async (ctx) => {
    const alvo = ctx.getAlvo(ctx.args);
    const segundo = (ctx.args || []).slice(-1)[0];
    const qtd = parseInt(segundo, 10);

    if (!alvo || isNaN(qtd) || qtd < 0) {
      return ctx.reply(__rmd_wrap(
        `╭── 🎯 *SETMSG* ┣━━━━━━━━━━━━━━╮\n` +
        `├› Uso: ${ctx.prefixo}setmsg @pessoa qntd\n` +
        `├› Define o total de msgs da pessoa.\n` +
        `├› Ex: pessoa com 100, setmsg 50 → fica com 50.\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    const antes = getAtividadeUsuario(ctx.jid, alvo.numero).msg || 0;
    setAtividadeMsg(ctx.jid, alvo.numero, qtd);

    await ctx.conn.sendMessage(ctx.jid, {
      text:
        `╭── 🎯 *MSGS SETADAS* ┣━━━━━━━━━━━━━━╮\n` +
        `├› 👤 @${alvo.numero}\n` +
        `├› 🔁 ${antes} → ${qtd}\n` +
        `╰┣━━━━━━━━━━━━━━╯`,
      mentions: [toJid(alvo.numero)],
    }, { quoted: ctx.msg });
  },
};
