import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { setBV, getBV, hasBV } from "../../banco/db.js";
import { LISTA_VARS } from "../../ajudantes/bv_vars.js";





export default {
  nome: "legendabv", aliases: ["setlegendabv", "bvtexto"], soGrupo: true,
  executar: async (ctx) => {
    const txt = ctx.args.join(" ").trim();
    if (!txt) {
      const cfg = getBV(ctx.jid);
      return ctx.reply(__rmd_wrap(
        `╭── 👋 *LEGENDA BV* ┣━━━━━━━━━━━━━━╮\n` +
        `├› Atual:\n├› ${cfg?.mensagem || "_(padrão)_"}\n┃\n` +
        `├› Use: ${ctx.prefixo}legendabv <texto>\n` +
        `╰┣━━━━━━━━━━━━━━╯\n\n` +
        LISTA_VARS
      ));
    }
    setBV(ctx.jid, txt);
    return ctx.reply(__rmd_wrap(`🩷 Legenda do *bem-vindo* atualizada. ✅\n\n${txt}`));
  },
};
