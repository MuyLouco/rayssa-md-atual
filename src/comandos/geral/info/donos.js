import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { getDonos, getDonoPrincipal } from "../../../banco/db.js";
import { topo, L, H, SEP, FOOTER } from "../../../ajudantes/visual.js";


// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/info/donos.js
//   Visual System v5.0 (WA-safe)
// ════════════════════════════════════════════════════════




export default {
  nome: "donos", aliases: ["listadonos", "criadores"],
  executar: async (ctx) => {
    const lista     = getDonos();
    const principal = getDonoPrincipal();

    if (!lista.length) return ctx.reply(__rmd_wrap("🩷 Nenhum dono cadastrado."));

    const ordenado = [
      ...lista.filter(n => n === principal),
      ...lista.filter(n => n !== principal),
    ];

    const linhas = [
      topo("DONOS DO RAYSSA", "👑"),
      L(`📊 Total: ${ordenado.length}`),
      `│`,
      H("⭐", "DONO PRINCIPAL"),
      principal ? `├› ◈ wa.me/${principal}` : `├› ◈ _não definido_`,
      SEP,
      ``,
      H("👥", "DEMAIS DONOS"),
      ...(ordenado.filter(n => n !== principal).length
        ? ordenado.filter(n => n !== principal).map(n => `├› ◈ wa.me/${n}`)
        : [`├› ◈ _nenhum_`]),
      SEP,
      ``,
      FOOTER,
    ];
    await ctx.conn.sendMessage(ctx.jid, { text: linhas.join("\n") }, { quoted: ctx.msg });
  },
};
