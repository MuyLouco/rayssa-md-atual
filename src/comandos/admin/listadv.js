import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { listWarnsByGroup, getWarns, getConfig } from "../../banco/db.js";
import { formatDate } from "../../ferramentas/utils.js";





export default {
  nome: "listadv",
  aliases: ["listaadv", "listadvs", "listaadvs", "advlist"],
  soGrupo: true,

  executar: async (ctx) => {
    const max = parseInt(getConfig("warn_max", "3"));

    // Se vier @mention ou citação → mostra histórico daquele membro específico
    const alvo = ctx.getAlvo(ctx.args);
    if (alvo) {
      const lista = getWarns(alvo.numero, ctx.jid);
      if (!lista.length) {
        return ctx.conn.sendMessage(ctx.jid, {
          text: `🩷 @${alvo.numero} _(${alvo.nome})_ não possui advertências. ✅`,
          mentions: alvo.mention,
        }, { quoted: ctx.msg });
      }

      const itens = lista.map((w, i) =>
        `├›  ${i + 1}. ${w.motivo || "Sem motivo"} _(${formatDate(w.warned_at)})_`
      ).join("\n");

      return ctx.conn.sendMessage(ctx.jid, {
        text:
          `╭── ⚠️ *ADVERTÊNCIAS* ┣━━━━━━━━━━━━━━╮\n` +
          `├› 👤 @${alvo.numero} _(${alvo.nome})_\n` +
          `├› 📊 Total: *${lista.length}/${max}*\n` +
          `├›\n` +
          `├› 📋 *HISTÓRICO:*\n` +
          `${itens}\n` +
          `╰┣━━━━━━━━━━━━━━╯`,
        mentions: alvo.mention,
      }, { quoted: ctx.msg });
    }

    // Sem alvo → lista todos com advertências no grupo
    const rows = listWarnsByGroup(ctx.jid);
    if (!rows.length) {
      return ctx.reply(__rmd_wrap("🩷 Nenhum membro possui advertências neste grupo. ✅"));
    }

    const itens = rows.map((r, i) =>
      `├›  ${i + 1}. +${r.number}  —  *${r.total}/${max}* adv`
    ).join("\n");

    return ctx.reply(__rmd_wrap(
      `╭── ⚠️ *LISTA DE ADVERTÊNCIAS* ┣━━━━━━━━━━━━━━╮\n` +
      `├› 🏠 ${ctx.nomeGrupo || "Grupo"}\n` +
      `├› 👥 ${rows.length} membro(s) advertido(s)\n` +
      `├›\n` +
      `${itens}\n` +
      `╰┣━━━━━━━━━━━━━━╯`
    ));
  },
};
