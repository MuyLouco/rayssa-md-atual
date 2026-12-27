import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { addAntilink, removeAntilink, hasAntilink, setAnti, getAnti } from "../../banco/db.js";
import { parseModo, rotuloModo } from "../../ajudantes/anti_helpers.js";

export default {
  nome: "antilink", aliases: ["nolink", "antil"], soGrupo: true,
  executar: async (ctx) => {
    if (!ctx.eAdminBot && !ctx.eAdminGrupo && !ctx.eDono)
      return ctx.reply(__rmd_wrap("🛡️ Este comando é exclusivo para administradores."));

    const arg   = ctx.args[0];
    const modo  = parseModo(arg);
    const atual = getAnti(ctx.jid, "link");
    const p     = ctx.prefixo;

    if (modo === "help") {
      return ctx.reply(__rmd_wrap(
        `╭── 🔗 *ANTI-LINK* ┣━━━━━━━━━━━━━━╮\n` +
        `├› Use: ${p}antilink *1*    (banir)\n` +
        `├›      ${p}antilink *adv*  (advertir)\n` +
        `├›      ${p}antilink *0*    (desativar)\n` +
        `├› Estado atual: ${rotuloModo(atual)}\n` +
        `┃\n` +
        `├› 📖 *Manual:* bloqueia qualquer\n` +
        `├› URL/link enviado no grupo.\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }
    if (modo === null) {
      return ctx.reply(__rmd_wrap(`🩷 Use *${p}antilink 1*, *adv* ou *0*.`));
    }

    setAnti(ctx.jid, "link", modo);
    if (modo === "off") removeAntilink(ctx.jid);
    else if (!hasAntilink(ctx.jid)) addAntilink(ctx.jid);

    return ctx.reply(__rmd_wrap(
      `╭── 🔗 *ANTI-LINK* ┣━━━━━━━━━━━━━━╮\n` +
      `├› Estado: ${rotuloModo(modo)}\n` +
      `╰┣━━━━━━━━━━━━━━╯`
    ));
  },
};
