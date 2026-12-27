import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";


// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/admin/antistatus.js            \\
//   Liga/desliga o bloqueio de status de grupo            \\
//   (groupStatusMessageV2 e citações de status)           \\
// ════════════════════════════════════════════════════════ \\

import {
  getAntiStatus,
  setAntiStatus,
} from "../../filtros/antistatus.js";

export default {
  nome: "antistatus",
  aliases: ["antistts"],
  desc: "Liga/desliga o bloqueio automático de status de grupo (groupStatusMessageV2). Apaga o status e BANE imediatamente quem postou. Também apaga citações/reações a status e bane o autor do status original. Use !delstts para limpar status antigos rastreados.",

  async executar(ctx) {
    if (!ctx.eGrupo)
      return ctx.reply(__rmd_wrap("🩷 Este comando só funciona em grupos."));
    if (!ctx.eAdminGrupo && !ctx.eAdminBot && !ctx.eDono)
      return ctx.reply(__rmd_wrap("🩷 Apenas *admins* podem configurar isso."));

    const arg   = String(ctx.args[0] || "").toLowerCase();
    const atual = getAntiStatus(ctx.jid);

    let novo;
    if (["adv","advertencia","advertência","warn"].includes(arg)) novo = "adv";
    else if (["1","on","ban","banir","ativar","ligar"].includes(arg)) novo = "ban";
    else if (["0","off","desativar","desligar"].includes(arg)) novo = "off";
    else if (!arg) {
      return ctx.reply(__rmd_wrap(
        `╭── 📢 *ANTI-STATUS DE GRUPO* ──╮\n` +
        `├› ${ctx.prefixo}antistts adv  → apaga + advertência\n` +
        `├› ${ctx.prefixo}antistts 1    → apaga + remove\n` +
        `├› ${ctx.prefixo}antistts 0    → desativa\n` +
        `├› Estado atual: ${atual === "adv" ? "⚠️ Advertência" : atual === "ban" ? "🚫 Banimento" : "❌ Desativado"}\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    } else {
      return ctx.reply(__rmd_wrap(`🩷 Use *${ctx.prefixo}antistts adv*, *1* ou *0*.`));
    }

    setAntiStatus(ctx.jid, novo);

    const estado = novo === "adv" ? "⚠️ *ADVERTÊNCIA*" : novo === "ban" ? "🚫 *BANIMENTO*" : "❌ *DESATIVADO*";
    const descr  = novo === "adv"
      ? "Status enviados neste grupo serão *apagados* e o autor receberá *advertência*. Ao atingir o limite de avisos, será removido."
      : novo === "ban"
        ? "Status enviados neste grupo serão *apagados* e o autor *removido automaticamente*."
        : "Membros podem usar status de grupo livremente.";

    return ctx.reply(__rmd_wrap(
      `╭── 📢 *ANTI-STATUS DE GRUPO* ──╮\n` +
      `┃\n` +
      `├› Estado: ${estado}\n` +
      `┃\n` +
      `├› ${descr}\n` +
      `┃\n` +
      `╰┣━━━━━━━━━━━━━━╯`
    ));
  },
};
