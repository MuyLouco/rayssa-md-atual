import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { listRankBan } from "../../banco/db.js";
import { toJid } from "../../ferramentas/utils.js";

// listbanrank → lista os banidos do rank do grupo atual (por @)

export default {
  nome: "listbanrank",
  soGrupo: true,
  executar: async (ctx) => {
    const banidos = listRankBan(ctx.jid);
    if (!banidos.length) {
      return ctx.reply(__rmd_wrap("🩷 Nenhum usuário banido do rank neste grupo."));
    }

    const linhas = banidos.map((n, i) => `├› ${i + 1}. @${n}`);
    await ctx.conn.sendMessage(ctx.jid, {
      text:
        `╭── 🚫 *BANIDOS DO RANK* ┣━━━━━━━━━━━━━━╮\n` +
        `├› 👥 Total: ${banidos.length}\n` +
        linhas.join("\n") + `\n` +
        `╰┣━━━━━━━━━━━━━━╯`,
      mentions: banidos.map(n => toJid(n)),
    }, { quoted: ctx.msg });
  },
};
