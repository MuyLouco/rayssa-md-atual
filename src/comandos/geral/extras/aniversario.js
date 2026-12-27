import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { box } from "../../../sistemas/box.js";


// ════════════════════════════════════════════════════════ \\
//   !aniversario  •  !aniversario remover                 \\
//   Cadastra, atualiza ou remove o aniversário do autor.  \\
//   Ao cadastrar: salva global + em todos grupos ativos.  \\
// ════════════════════════════════════════════════════════ \\

import {
  setAniversario, removerAniversario, getAniversario,
  addAniversarioGp, delAniversarioGpAll,
  gruposAtivos, getGruposDoNumero,
  grupoAtivo,
  validarData, fmtDM,
} from "../../../sistemas/aniversario.js";


export default {
  nome: "aniversario",
  aliases: ["niver","aniversário","birthday"],
  executar: async (ctx) => {
    if (ctx.eGrupo && !grupoAtivo(ctx.jid)) {
      return ctx.reply(__rmd_wrap(box("🎂 SISTEMA INATIVO", [
        `O sistema de aniversários não está`,
        `ativado neste grupo.`,
        ``,
        `📌 Peça a um admin para ativar:`,
        `➤ ${ctx.prefixo}anivergp`,
      ])));
    }

    const arg = (ctx.args[0] || "").trim().toLowerCase();
    const num = ctx.autorNumber;
    const tag = `@${num}`;
    const ment = [ctx.autorJid];

    // ─── REMOVER ┣━━━━━━━━━━━━━━
    if (["remover","remove","rm","apagar","off"].includes(arg)) {
      const ok = removerAniversario(num);
      delAniversarioGpAll(num); // remove de todos os grupos globalmente
      const titulo = ok ? "🗑️ ANIVERSÁRIO REMOVIDO" : "🩷 NADA PARA REMOVER";
      const linhas = ok
        ? [
            `👤 ${tag}`,
            `📅 seu aniversário foi removido`,
            `de todos os grupos também.`,
            ``,
            `🩷 pode cadastrar de novo com:`,
            `➤ ${ctx.prefixo}aniversario DD/MM`,
          ]
        : [
            `👤 ${tag}`,
            `❌ você não tinha aniversário`,
            `cadastrado.`,
            ``,
            `🩷 cadastre com:`,
            `➤ ${ctx.prefixo}aniversario DD/MM`,
          ];
      return ctx.conn.sendMessage(ctx.from, { text: box(titulo, linhas), mentions: ment }, { quoted: ctx.msg });
    }

    // ─── CONSULTAR ┣━━━━━━━━━━━━━━
    if (!arg) {
      const atual = getAniversario(num);
      const meuGps = atual ? getGruposDoNumero(num) : [];
      const linhas = atual
        ? [
            `👤 ${tag}`,
            `📅 aniversário cadastrado:`,
            `➤ *${fmtDM(atual.dia, atual.mes)}*`,
            ``,
            `📋 ativo em *${meuGps.length}* grupo(s)`,
            `🛠️ trocar:  ${ctx.prefixo}aniversario DD/MM`,
            `🗑️ remover: ${ctx.prefixo}aniversario remover`,
          ]
        : [
            `👤 ${tag}`,
            `❌ você ainda não tem aniversário`,
            `cadastrado.`,
            ``,
            `🩷 cadastre com:`,
            `➤ ${ctx.prefixo}aniversario DD/MM`,
            `📋 ver lista: ${ctx.prefixo}aniversarios`,
          ];
      return ctx.conn.sendMessage(ctx.from, { text: box("🎂 ANIVERSÁRIO", linhas), mentions: ment }, { quoted: ctx.msg });
    }

    // ─── CADASTRAR / ATUALIZAR ┣━━━━━━━━━━━━━━
    const m = arg.match(/^(\d{1,2})[\/\-.](\d{1,2})$/);
    if (!m) {
      return ctx.reply(__rmd_wrap(box("🩷 USO INCORRETO", [
        `formato esperado: *DD/MM*`,
        ``,
        `📌 exemplos:`,
        `➤ ${ctx.prefixo}aniversario 15/08`,
        `➤ ${ctx.prefixo}aniversario remover`,
      ])));
    }

    const dia = parseInt(m[1], 10), mes = parseInt(m[2], 10);
    if (!validarData(dia, mes)) {
      return ctx.reply(__rmd_wrap(box("🩷 DATA INVÁLIDA", [
        `essa data não existe no calendário.`,
        ``,
        `📌 exemplo válido:`,
        `➤ ${ctx.prefixo}aniversario 15/08`,
      ])));
    }

    const anterior = getAniversario(num);
    setAniversario(num, dia, mes);

    // Sync com todos os grupos ativos
    const gps = gruposAtivos();
    for (const gp of gps) addAniversarioGp(num, gp);

    const tituloOk = anterior ? "🔄 ANIVERSÁRIO ATUALIZADO" : "🎉 ANIVERSÁRIO SALVO";
    const linhasOk = anterior
      ? [
          `👤 ${tag}`,
          `📅 atualizado:`,
          `➤ de ${fmtDM(anterior.dia, anterior.mes)} para *${fmtDM(dia, mes)}*`,
          ``,
          `📋 ativo em *${gps.length}* grupo(s)`,
          `🩷 tudo certo!`,
        ]
      : [
          `👤 ${tag}`,
          `📅 aniversário salvo:`,
          `➤ *${fmtDM(dia, mes)}*`,
          ``,
          `🥳 no seu aniversário:`,
          `• o grupo ganhará tema especial`,
          `• o bot envia parabéns automáticos`,
          `• todos serão marcados`,
          ``,
          `📋 cadastrado em *${gps.length}* grupo(s)`,
          `🩷 agora é só esperar o bolo!`,
        ];

    await ctx.conn.sendMessage(ctx.from, { text: box(tituloOk, linhasOk), mentions: ment }, { quoted: ctx.msg });
  },
};
