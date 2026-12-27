import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";


// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/admin/antistatusmencao.js      \\
//   Liga/desliga o bloqueio de menção de status no grupo  \\
// ════════════════════════════════════════════════════════ \\

import {
  getAntiStatusMencao,
  setAntiStatusMencao,
} from "../../filtros/antistatusmencao.js";

export default {
  nome: "antistatusmencao",
  aliases: ["antimencaostts", "antimencaostatus"],
  desc: "Liga/desliga o bloqueio de menção de status no grupo. Quem mencionar o grupo nos status é removido.",

  async executar(ctx) {
    if (!ctx.eGrupo)
      return ctx.reply(__rmd_wrap("🩷 Este comando só funciona em grupos."));
    if (!ctx.eAdminGrupo && !ctx.eAdminBot && !ctx.eDono)
      return ctx.reply(__rmd_wrap("🩷 Apenas *admins* podem configurar isso."));

    const arg = (ctx.args[0] || "").toLowerCase();
    const atual = getAntiStatusMencao(ctx.jid);

    let novo;
    if (arg === "1")       novo = true;
    else if (arg === "0") novo = false;
    else                    novo = !atual;

    setAntiStatusMencao(ctx.jid, novo);

    const estado = novo ? "✅ *ATIVADO*" : "❌ *DESATIVADO*";
    const descr  = novo
      ? "Quem mencionar este grupo nos status será *removido automaticamente*.\nAdmins recebem apenas aviso."
      : "Membros podem mencionar o grupo nos status livremente.";

    return ctx.reply(__rmd_wrap(
      `╭── 📢 *ANTI-MENÇÃO DE STATUS* ──╮\n` +
      `┃\n` +
      `├› Estado: ${estado}\n` +
      `┃\n` +
      `├› ${descr}\n` +
      `┃\n` +
      `╰┣━━━━━━━━━━━━━━╯`
    ));
  },
};
