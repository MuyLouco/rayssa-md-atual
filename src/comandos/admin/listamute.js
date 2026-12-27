import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { listMutedUsers } from "../../banco/db.js";
import { toJid } from "../../ferramentas/utils.js";
import { topo, base, L, H, SEP, FOOTER } from "../../ajudantes/visual.js";


// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/admin/listamute.js
//   Visual System v5.0 (WA-safe)
// ════════════════════════════════════════════════════════





export default {
  nome: "listamute",
  aliases: ["listmute", "mutados"],
  soGrupo: true,
  executar: async (ctx) => {
    const lista = listMutedUsers(ctx.jid);
    if (!lista.length) return ctx.reply(__rmd_wrap("🩷 Nenhum usuário mutado neste grupo."));

    const linhas = lista.map((m, i) => {
      const data = new Date(m.muted_at).toLocaleDateString("pt-BR");
      return `├› ◈ ${i + 1}. 🔇 @${m.number}  _(${data})_`;
    });

    const txt = [
      topo("MUTADOS DO GRUPO", "🔇"),
      L(`📊 Total: ${lista.length}`),
      base(),
      ``,
      H("👥", "USUÁRIOS"),
      ...linhas,
      SEP,
      ``,
      FOOTER,
    ].join("\n");

    await ctx.conn.sendMessage(ctx.jid, {
      text: txt,
      mentions: lista.map(m => toJid(m.number)),
    }, { quoted: ctx.msg });
  },
};
