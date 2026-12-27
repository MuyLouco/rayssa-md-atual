import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { getAnti, setAnti } from "../../banco/db.js";
import { parseModo, rotuloModo } from "../../ajudantes/anti_helpers.js";

export default {
  nome: "antiall", aliases: ["noall"], soGrupo: true, categoria: "admin",
  executar: async (ctx) => {
    if (!ctx.eAdminBot && !ctx.eAdminGrupo && !ctx.eDono)
      return ctx.reply(__rmd_wrap("🛡️ Este comando é exclusivo para administradores."));

    const arg   = ctx.args[0];
    const modo  = parseModo(arg);
    const atual = getAnti(ctx.jid, "all");
    const p     = ctx.prefixo;

    if (modo === "help") {
      return ctx.reply(__rmd_wrap(
        `╭── 🚫 *ANTI-ALL* ┣━━━━━━━━━━━━━━╮\n` +
        `├› Use: ${p}antiall *1*    (banir)\n` +
        `├›      ${p}antiall *adv*  (advertir)\n` +
        `├›      ${p}antiall *0*    (desativar)\n` +
        `├› Estado atual: ${rotuloModo(atual)}\n` +
        `┃\n` +
        `├› 📖 *Manual:* pune quem usar\n` +
        `├› @all no grupo sem ser admin.\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }
    if (modo === null) {
      return ctx.reply(__rmd_wrap(`🩷 Use *${p}antiall 1*, *adv* ou *0*.`));
    }
    setAnti(ctx.jid, "all", modo);
    return ctx.reply(__rmd_wrap(
      `╭── 🚫 *ANTI-ALL* ┣━━━━━━━━━━━━━━╮\n` +
      `├› Estado: ${rotuloModo(modo)}\n` +
      `╰┣━━━━━━━━━━━━━━╯`
    ));
  },
};
