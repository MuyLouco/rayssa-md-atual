import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { getAntifloodModo, setAntifloodModo } from "../../banco/db.js";
import { parseModo, rotuloModo } from "../../ajudantes/anti_helpers.js";

export default {
  nome: "antiflood", aliases: ["antispam"],
  executar: async (ctx) => {
    if (!ctx.eAdminBot && !ctx.eAdminGrupo && !ctx.eDono)
      return ctx.reply(__rmd_wrap("🛡️ Este comando é exclusivo para administradores."));

    const arg   = ctx.args[0];
    const modo  = parseModo(arg);
    const atual = getAntifloodModo();
    const p     = ctx.prefixo;

    if (modo === "help") {
      return ctx.reply(__rmd_wrap(
        `╭── 🚨 *ANTI-FLOOD* ┣━━━━━━━━━━━━━━╮\n` +
        `├› Use: ${p}antiflood *1*    (banir)\n` +
        `├›      ${p}antiflood *adv*  (advertir)\n` +
        `├›      ${p}antiflood *0*    (desativar)\n` +
        `├› Estado atual: ${rotuloModo(atual)}\n` +
        `┃\n` +
        `├› 📖 *Manual:* pune quem mandar\n` +
        `├› muitas mensagens em pouco tempo.\n` +
        `├› Limite: ${p}limiteflood <msgs> <segs>\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }
    if (modo === null) {
      return ctx.reply(__rmd_wrap(`🩷 Use *${p}antiflood 1*, *adv* ou *0*.`));
    }

    setAntifloodModo(modo);
    return ctx.reply(__rmd_wrap(
      `╭── 🚨 *ANTI-FLOOD* ┣━━━━━━━━━━━━━━╮\n` +
      `├› Estado: ${rotuloModo(modo)}\n` +
      `╰┣━━━━━━━━━━━━━━╯`
    ));
  },
};
