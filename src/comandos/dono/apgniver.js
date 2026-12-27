import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { removerAniversario, delAniversarioGpAll, delAniversarioGp, getAniversario, fmtDM } from "../../sistemas/aniversario.js";
import { extractNumber } from "../../ferramentas/utils.js";
import { box } from "../../sistemas/box.js";


// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/dono/apgniver.js                 \\
//   Dono remove aniversário de alguém                     \\
//   !apgniver @pessoa  — remove global + todos os grupos  \\
//   !apgnivergp @pessoa — remove só do grupo atual        \\
// ════════════════════════════════════════════════════════ \\





// ─── apgniver — global + remove de todos os grupos ───
const cmdApgniver = {
  nome: "apgniver",
  aliases: ["delniver", "apagarniver", "rmniver"],
  categoria: "dono",
  executar: async (ctx) => {
    let num = null;
    if (ctx.msg?.message?.extendedTextMessage?.contextInfo?.mentionedJid?.length) {
      num = extractNumber(ctx.msg.message.extendedTextMessage.contextInfo.mentionedJid[0]);
    }
    if (!num) num = extractNumber(ctx.args[0] || "");
    if (!num) {
      return ctx.reply(__rmd_wrap(box("📖 USO: APGNIVER", [
        `Remove o aniversário de alguém globalmente.`,
        ``,
        `📌 Uso:`,
        `➤ ${ctx.prefixo}apgniver @pessoa`,
        `➤ ${ctx.prefixo}apgniver 5511999...`,
        ``,
        `⚠️ Remove do global e de todos os grupos.`,
      ])));
    }

    const anterior = getAniversario(num);
    const okGlobal = removerAniversario(num);
    delAniversarioGpAll(num);

    if (!okGlobal) {
      return ctx.reply(__rmd_wrap(box("⚠️ NÃO ENCONTRADO", [
        `👤 @${num}`,
        ``,
        `❌ Não tinha aniversário cadastrado.`,
      ])));
    }

    return ctx.reply(__rmd_wrap(box("🗑️ ANIVERSÁRIO REMOVIDO", [
      `👤 @${num}`,
      anterior ? `📅 era: ${fmtDM(anterior.dia, anterior.mes)}` : "",
      ``,
      `✅ Removido do global e de todos os grupos.`,
    ].filter(Boolean))));
  },
};

// ─── apgnivergp — só do grupo atual ───
const cmdApgnivergp = {
  nome: "apgnivergp",
  aliases: ["delnivergp", "rmnivergp"],
  categoria: "dono",
  soGrupo: true,
  executar: async (ctx) => {
    let num = null;
    if (ctx.msg?.message?.extendedTextMessage?.contextInfo?.mentionedJid?.length) {
      num = extractNumber(ctx.msg.message.extendedTextMessage.contextInfo.mentionedJid[0]);
    }
    if (!num) num = extractNumber(ctx.args[0] || "");
    if (!num) {
      return ctx.reply(__rmd_wrap(box("📖 USO: APGNIVERGP", [
        `Remove o aniversário de alguém só deste grupo.`,
        ``,
        `📌 Uso:`,
        `➤ ${ctx.prefixo}apgnivergp @pessoa`,
        ``,
        `📌 O global permanece, só sai desta lista.`,
      ])));
    }

    const ok = delAniversarioGp(num, ctx.jid);

    if (!ok) {
      return ctx.reply(__rmd_wrap(box("⚠️ NÃO ENCONTRADO", [
        `👤 @${num}`,
        ``,
        `❌ Não estava na lista deste grupo.`,
      ])));
    }

    return ctx.reply(__rmd_wrap(box("🗑️ REMOVIDO DO GRUPO", [
      `👤 @${num}`,
      ``,
      `✅ Removido só deste grupo.`,
      `🌍 Para remover global: ${ctx.prefixo}apgniver`,
    ])));
  },
};

export default [cmdApgniver, cmdApgnivergp];
