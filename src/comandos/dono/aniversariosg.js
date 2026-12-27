import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { todosAniversarios, fmtDM, ordenarPorAno } from "../../sistemas/aniversario.js";
import { topo, SEP } from "../../ajudantes/visual.js";





const MES_SIGNO = ["♑️","♒️","♓️","♈️","♉️","♊️","♋️","♌️","♍️","♎️","♏️","♐️"];
const MES_NOME  = ["JANEIRO","FEVEREIRO","MARÇO","ABRIL","MAIO","JUNHO",
                   "JULHO","AGOSTO","SETEMBRO","OUTUBRO","NOVEMBRO","DEZEMBRO"];

export default {
  nome: "aniversariosg",
  aliases: ["aniversariosglobal", "aniversáriosg", "aniversáriosglobal", "niversg", "niversglobal", "listaniverg"],
  apenasDono: true,
  executar: async (ctx) => {
    if (!ctx.eDono) return ctx.reply(__rmd_wrap("👑 Este comando é exclusivo do meu dono."));

    const todos = todosAniversarios();

    if (!todos.length) {
      return ctx.reply(__rmd_wrap(
        topo("ANIVERSÁRIOS GLOBAIS", "🎂") + "\n" +
        "├› _Nenhum aniversário cadastrado no sistema._\n" +
        "╰› 🩷 Rayssa MD"
      ));
    }

    const ordenados = ordenarPorAno(todos);

    // Agrupa por mês
    const porMes = {};
    for (const a of ordenados) {
      if (!porMes[a.mes]) porMes[a.mes] = [];
      porMes[a.mes].push(a);
    }

    const mesesOrdenados = Object.keys(porMes).map(Number).sort((a, b) => a - b);

    const linhas = [];
    linhas.push(topo("ANIVERSÁRIOS GLOBAIS", "🎂"));
    linhas.push(`├› 📊 Total cadastrado: *${todos.length}*`);
    linhas.push("│");

    const mentions = [];

    for (const mes of mesesOrdenados) {
      const emoji = MES_SIGNO[mes - 1];
      const nome  = MES_NOME[mes - 1];
      linhas.push(`┣━━━ ${emoji} *${nome}*`);

      for (const a of porMes[mes]) {
        const jid = `${a.number}@s.whatsapp.net`;
        mentions.push(jid);
        linhas.push(`├› 📅 *${fmtDM(a.dia, a.mes)}* — @${a.number} *(${a.number})*`);
      }
      linhas.push("│");
    }

    linhas.push(SEP);
    linhas.push("╰› 🩷 Rayssa MD");

    await ctx.conn.sendMessage(ctx.from, {
      text: linhas.join("\n"),
      mentions,
    }, { quoted: ctx.msg });
  },
};
