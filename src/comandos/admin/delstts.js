import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { delAllTrackedStatus } from "../../filtros/antistatus.js";
import { isDono } from "../../ferramentas/permissoes.js";
import { extractNumber } from "../../ferramentas/utils.js";


// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/admin/delstts.js               \\
//   Apaga todos os status de grupo rastreados              \\
//   (groupStatusMessageV2 / citações) neste grupo.         \\
//   Útil para limpar status "não apagáveis" que escaparam  \\
//   do Anti-Status automático.                              \\
// ════════════════════════════════════════════════════════ \\



export default {
  nome: "delstts",
  aliases: ["delstatus", "limparstatus"],
  desc: "Apaga todos os status de grupo (groupStatusMessageV2) que o bot rastreou neste grupo. Responda (cite) um status com !delstts para apagar e banir manualmente, mesmo sem rastreamento prévio.",

  async executar(ctx) {
    if (!ctx.eGrupo)
      return ctx.reply(__rmd_wrap("🩷 Este comando só funciona em grupos."));
    if (!ctx.eAdminGrupo && !ctx.eAdminBot && !ctx.eDono)
      return ctx.reply(__rmd_wrap("🛡️ Este comando é exclusivo para administradores."));

    // ── Caso 1: comando usado citando/respondendo um status diretamente ──
    if (ctx.temCitacao) {
      const qm = ctx.quotedMsg || {};
      const content = ctx.msg?.message || {};
      const msgType = Object.keys(content)[0] || "";
      const ctxInfo = content?.[msgType]?.contextInfo || content?.extendedTextMessage?.contextInfo || {};

      const ehStatus =
        qm.groupStatusMessageV2 ||
        qm.groupStatusMessage   ||
        JSON.stringify(qm).includes('"isGroupStatus":true') ||
        ctxInfo?.isGroupStatus ||
        ctxInfo?.groupStatusMentionMessage;

      if (ehStatus) {
        const stanzaId   = ctxInfo?.stanzaId;
        const participant = ctx.quotedParticipant;

        const botJid = (ctx.conn.user?.id  || "").split(":")[0].split("@")[0];
        const botLid = (ctx.conn.user?.lid || "").split(":")[0].split("@")[0];
        const partNum = (participant || "").split(":")[0].split("@")[0];
        const isBot = ctx.quotedEhDoBot || partNum === botJid || partNum === botLid;

        const payload = {
          remoteJid: ctx.jid,
          fromMe:    isBot,
          id:        stanzaId,
        };
        if (!isBot) payload.participant = participant;

        let apagouMsg = "✅ Apagado.";
        try {
          await ctx.conn.sendMessage(ctx.jid, { delete: payload });
        } catch {
          apagouMsg = "⚠️ Não foi possível apagar (pode ser 'não apagável').";
        }

        let baniuMsg = "";
        const ehDonoAutor = !isBot && participant && isDono(extractNumber(participant));
        if (ehDonoAutor) {
          baniuMsg = "🛡️ O autor é o *dono* do bot — não foi removido.";
        } else if (!isBot && participant) {
          try {
            await ctx.conn.groupParticipantsUpdate(ctx.jid, [participant], "remove");
            baniuMsg = "✅ Autor removido do grupo.";
          } catch {
            baniuMsg = "⚠️ Não foi possível remover o autor (bot precisa ser admin).";
          }
        }

        return ctx.reply(__rmd_wrap(
          `╭── 🧹 *DELSTTS* ──╮\n` +
          `┃\n` +
          `├› Status: ${apagouMsg}\n` +
          (baniuMsg ? `├› Autor: ${baniuMsg}\n` : ``) +
          `┃\n` +
          `╰┣━━━━━━━━━━━━━━╯`
        ));
      }

      return ctx.reply(__rmd_wrap(
        `🩷 A mensagem citada não parece ser um status de grupo.`
      ));
    }

    // ── Caso 2: sem citação — limpa todos os status rastreados ──
    const { total, apagados } = await delAllTrackedStatus(ctx.conn, ctx.jid);

    if (total === 0) {
      return ctx.reply(__rmd_wrap(
        `╭── 🧹 *DELSTTS* ──╮\n` +
        `┃\n` +
        `├› Nenhum status rastreado neste grupo até o momento.\n` +
        `├› Dica: ative o !antistatus para que novos status sejam\n` +
        `├› rastreados automaticamente.\n` +
        `├› Ou responda (cite) um status com !delstts para\n` +
        `├› apagar/banir manualmente.\n` +
        `┃\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    return ctx.reply(__rmd_wrap(
      `╭── 🧹 *DELSTTS* ──╮\n` +
      `┃\n` +
      `├› Status rastreados: ${total}\n` +
      `├› Apagados com sucesso: ${apagados}\n` +
      `┃\n` +
      `├› Status que não puderam ser apagados podem ser\n` +
      `├› "não apagáveis" pelo WhatsApp ou já removidos.\n` +
      `┃\n` +
      `╰┣━━━━━━━━━━━━━━╯`
    ));
  },
};
