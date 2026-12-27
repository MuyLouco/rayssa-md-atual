import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { isSoadm, listBlockGrupo, listBlockGlobal, isBotOff } from "../../../sistemas/restricoes.js";
import { painel, dot } from "../../../ajudantes/visual.js";


// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/extras/cmdstatus.js
//   Visual System v5.0 (WA-safe)
// ════════════════════════════════════════════════════════





export default {
  nome: "cmdstatus",
  aliases: ["statuscmd"],
  executar: async (ctx) => {
    const botOff = isBotOff();
    const secoes = [
      {
        emoji: "🛑", titulo: "BOT",
        itens: [`${dot(!botOff)} ${botOff ? "OFF — só donos" : "ON — liberado"}`],
      },
    ];

    if (ctx.eGrupo) {
      const soadm = isSoadm(ctx.jid);
      const lst = listBlockGrupo(ctx.jid);
      const restritos = lst.filter(r => r.modo === "admin");
      const totais    = lst.filter(r => r.modo === "all");

      secoes.push({
        emoji: "👑", titulo: "SOADM",
        itens: [`${dot(soadm)} ${soadm ? "ON — só admins" : "OFF — liberado"}`],
      });
      secoes.push({
        emoji: "🔑", titulo: "RESTRITOS A ADMINS",
        itens: restritos.length ? restritos.map(r => `!${r.cmd}`) : [`_nenhum_`],
      });
      secoes.push({
        emoji: "🔒", titulo: "BLOQUEADOS NO GRUPO",
        itens: totais.length ? totais.map(r => `!${r.cmd}`) : [`_nenhum_`],
      });
    }

    const gl = listBlockGlobal();
    secoes.push({
      emoji: "🌍", titulo: "BLOQUEADOS GLOBALMENTE",
      itens: gl.length ? gl.map(c => `!${c}`) : [`_nenhum_`],
    });

    await ctx.reply(__rmd_wrap(painel({
      titulo: "STATUS DO GRUPO",
      emoji:  "📋",
      header: [`_restrições e bloqueios em vigor_`],
      secoes,
    })));
  },
};
