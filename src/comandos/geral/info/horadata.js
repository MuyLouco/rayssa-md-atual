import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { card } from "../../../ajudantes/visual.js";


// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/info/horadata.js
//   Visual System v5.0 (WA-safe)
// ════════════════════════════════════════════════════════



export default {
  nome: "hora",
  aliases: ["data", "horadata", "relogio", "clock"],
  executar: async (ctx) => {
    const agora = new Date();
    const ds = ["Domingo","Segunda-feira","Terça-feira","Quarta-feira","Quinta-feira","Sexta-feira","Sábado"];
    const ms = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho","Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];

    const dia  = String(agora.getDate()).padStart(2, "0");
    const mes  = String(agora.getMonth() + 1).padStart(2, "0");
    const ano  = agora.getFullYear();
    const hora = String(agora.getHours()).padStart(2, "0");
    const min  = String(agora.getMinutes()).padStart(2, "0");
    const seg  = String(agora.getSeconds()).padStart(2, "0");

    await ctx.reply(__rmd_wrap(card({
      titulo: "HORA & DATA",
      emoji:  "🕐",
      linhas: [
        `📅 ${ds[agora.getDay()]}`,
        `📆 ${dia} de ${ms[agora.getMonth()]} de ${ano}`,
        `🗓️ ${dia}/${mes}/${ano}`,
        `⏰ ${hora}:${min}:${seg}`,
      ],
    })));
  },
};
