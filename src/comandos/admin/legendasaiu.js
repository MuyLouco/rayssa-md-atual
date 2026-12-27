import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { setDesp, getDesp } from "../../banco/db.js";
import { LISTA_VARS } from "../../ajudantes/bv_vars.js";





export default {
  nome: "legendasaiu", aliases: ["setlegendasaiu", "saiutexto"], soGrupo: true,
  executar: async (ctx) => {
    const txt = ctx.args.join(" ").trim();
    if (!txt) {
      const cfg = getDesp(ctx.jid);
      return ctx.reply(__rmd_wrap(
        `╭── 👋 *LEGENDA SAIU* ───────╮\n` +
        `├› Atual:\n├› ${cfg?.mensagem || "_(padrão)_"}\n┃\n` +
        `├› Use: ${ctx.prefixo}legendasaiu <texto>\n` +
        `╰┣━━━━━━━━━━━━━━╯\n\n` +
        LISTA_VARS
      ));
    }
    setDesp(ctx.jid, txt);
    return ctx.reply(__rmd_wrap(`🩷 Legenda de *despedida* atualizada. ✅\n\n${txt}`));
  },
};
