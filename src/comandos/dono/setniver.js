import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { setAniversario, addAniversarioGp, gruposAtivos, getAniversario, validarData, fmtDM } from "../../sistemas/aniversario.js";
import { extractNumber, toJid } from "../../ferramentas/utils.js";
import { box } from "../../sistemas/box.js";


// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/dono/setniver.js                 \\
//   Dono adiciona/define aniversário de outra pessoa      \\
//   !setniver @pessoa DD/MM  — global + todos os grupos  \\
//   !setnivergp @pessoa DD/MM — só no grupo atual        \\
// ════════════════════════════════════════════════════════ \\





// ─── setniver — global + todos os grupos ───
const cmdSetniver = {
  nome: "setniver",
  aliases: ["addniver", "setar_niver"],
  categoria: "dono",
  executar: async (ctx) => {
    // Uso: !setniver @pessoa 15/08  ou  !setniver 5511999... 15/08
    const args = ctx.args;
    if (args.length < 2) {
      return ctx.reply(__rmd_wrap(box("📖 USO: SETNIVER", [
        `Define o aniversário de alguém globalmente.`,
        ``,
        `📌 Uso:`,
        `➤ ${ctx.prefixo}setniver @pessoa DD/MM`,
        `➤ ${ctx.prefixo}setniver 5511999... DD/MM`,
        ``,
        `🌍 Salva global + em todos os grupos ativos.`,
      ])));
    }

    // Pega número da menção ou do primeiro arg
    let num = null;
    if (ctx.msg?.message?.extendedTextMessage?.contextInfo?.mentionedJid?.length) {
      num = extractNumber(ctx.msg.message.extendedTextMessage.contextInfo.mentionedJid[0]);
    }
    if (!num) num = extractNumber(args[0]);
    if (!num) return ctx.reply(__rmd_wrap("🩷 Informe o número ou mencione a pessoa."));

    // Data é o último arg
    const dataStr = args[args.length - 1];
    const match = dataStr.match(/^(\d{1,2})[\/\-.](\d{1,2})$/);
    if (!match) return ctx.reply(__rmd_wrap("🩷 Formato inválido. Use DD/MM."));

    const dia = parseInt(match[1], 10), mes = parseInt(match[2], 10);
    if (!validarData(dia, mes)) return ctx.reply(__rmd_wrap("🩷 Data inválida."));

    const anterior = getAniversario(num);
    setAniversario(num, dia, mes);
    const gps = gruposAtivos();
    for (const gp of gps) addAniversarioGp(num, gp);

    return ctx.reply(__rmd_wrap(box("✅ ANIVERSÁRIO DEFINIDO", [
      `👤 @${num}`,
      `📅 data: *${fmtDM(dia, mes)}*`,
      anterior ? `🔄 anterior: ${fmtDM(anterior.dia, anterior.mes)}` : `🆕 cadastro novo`,
      ``,
      `📋 adicionado em *${gps.length}* grupo(s).`,
    ])));
  },
};

// ─── setnivergp — só no grupo atual ───
const cmdSetnivergp = {
  nome: "setnivergp",
  aliases: ["addnivergp"],
  categoria: "dono",
  soGrupo: true,
  executar: async (ctx) => {
    const args = ctx.args;
    if (args.length < 2) {
      return ctx.reply(__rmd_wrap(box("📖 USO: SETNIVERGP", [
        `Define o aniversário de alguém só neste grupo.`,
        ``,
        `📌 Uso:`,
        `➤ ${ctx.prefixo}setnivergp @pessoa DD/MM`,
        ``,
        `📌 Não afeta outros grupos nem o global.`,
      ])));
    }

    let num = null;
    if (ctx.msg?.message?.extendedTextMessage?.contextInfo?.mentionedJid?.length) {
      num = extractNumber(ctx.msg.message.extendedTextMessage.contextInfo.mentionedJid[0]);
    }
    if (!num) num = extractNumber(args[0]);
    if (!num) return ctx.reply(__rmd_wrap("🩷 Informe o número ou mencione a pessoa."));

    const dataStr = args[args.length - 1];
    const match = dataStr.match(/^(\d{1,2})[\/\-.](\d{1,2})$/);
    if (!match) return ctx.reply(__rmd_wrap("🩷 Formato inválido. Use DD/MM."));

    const dia = parseInt(match[1], 10), mes = parseInt(match[2], 10);
    if (!validarData(dia, mes)) return ctx.reply(__rmd_wrap("🩷 Data inválida."));

    // Salva global (sem data não tem lógica de aniversário)
    setAniversario(num, dia, mes);
    // Adiciona só neste grupo
    addAniversarioGp(num, ctx.jid);

    return ctx.reply(__rmd_wrap(box("✅ ANIVERSÁRIO NO GRUPO", [
      `👤 @${num}`,
      `📅 data: *${fmtDM(dia, mes)}*`,
      ``,
      `📌 Adicionado só neste grupo.`,
      `🌍 Para global: ${ctx.prefixo}setniver`,
    ])));
  },
};

export default [cmdSetniver, cmdSetnivergp];
