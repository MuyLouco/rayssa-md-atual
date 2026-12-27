import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { removerAtividadeMsg, getAtividadeUsuario } from "../../banco/db.js";
import { toJid } from "../../ferramentas/utils.js";

// rmmsg @ qntd  → subtrai qntd msgs
// rmmsg @ all   → zera todas as msgs

export default {
  nome: "rmmsg",
  soGrupo: true,
  executar: async (ctx) => {
    const alvo = ctx.getAlvo(ctx.args);
    const segundo = (ctx.args || []).slice(-1)[0];
    const isAll = String(segundo || "").toLowerCase() === "all";
    const qtd = isAll ? null : parseInt(segundo, 10);

    if (!alvo || (!isAll && (!qtd || qtd < 1))) {
      return ctx.reply(__rmd_wrap(
        `╭── 🗑️ *RMMSG* ┣━━━━━━━━━━━━━━╮\n` +
        `├› Uso: ${ctx.prefixo}rmmsg @pessoa qntd\n` +
        `├›      ${ctx.prefixo}rmmsg @pessoa all\n` +
        `├› Remove certa quantidade de msgs (ou todas).\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    const antes = getAtividadeUsuario(ctx.jid, alvo.numero).msg || 0;
    removerAtividadeMsg(ctx.jid, alvo.numero, isAll ? "all" : qtd);
    const depois = getAtividadeUsuario(ctx.jid, alvo.numero).msg || 0;

    await ctx.conn.sendMessage(ctx.jid, {
      text:
        `╭── 🗑️ *MSGS REMOVIDAS* ┣━━━━━━━━━━━━━━╮\n` +
        `├› 👤 @${alvo.numero}\n` +
        `├› 📉 ${antes} → ${depois}\n` +
        `├› 🔻 ${isAll ? "TODAS" : `-${qtd}`}\n` +
        `╰┣━━━━━━━━━━━━━━╯`,
      mentions: [toJid(alvo.numero)],
    }, { quoted: ctx.msg });
  },
};
