import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { db } from "../../../banco/relacionamentos.js";
import { toJid } from "../../../ferramentas/utils.js";
import { topo, base, L, H, SEP, FOOTER } from "../../../ajudantes/visual.js";


// ════════════════════════════════════════════════════════
//   RAYSSA MD — geral/casamento/topcasais.js
//   Visual System v5.0 (WA-safe)
// ════════════════════════════════════════════════════════





const R = { topCasais: db.prepare(`SELECT * FROM relacionamentos ORDER BY desde ASC LIMIT ?`) };

function tempoCurto(desde) {
  const diff = Math.max(0, Date.now() - desde);
  const seg = Math.floor(diff / 1000);
  if (seg < 60)    return `${seg}s`;
  const min = Math.floor(seg / 60);
  if (min < 60)    return `${min}min`;
  const h = Math.floor(min / 60);
  if (h < 24)      return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}

export default {
  nome: "topcasais",
  aliases: ["rankcasais", "casais"],
  soGrupo: true,
  executar: async (ctx) => {
    const casais = R.topCasais.all(10);
    if (!casais.length) return ctx.reply(__rmd_wrap("🩷 nenhum casal por aqui ainda 👀"));

    const mentions = [];
    const itens = casais.map((r, i) => {
      mentions.push(toJid(r.user1), toJid(r.user2));
      return `${i + 1}. @${r.user1} + @${r.user2}: *${tempoCurto(r.desde)}*`;
    });

    const txt = `𑁍༺ 💕 *RANKING DE CASAIS* ༻𑁍\n\n${itens.join("\n")}`;

    await ctx.conn.sendMessage(ctx.jid, { text: txt, mentions }, { quoted: ctx.msg });
  },
};
