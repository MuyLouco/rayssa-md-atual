import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { setLegenda, getLegenda } from "../../banco/db.js";
import { LISTA_VARS } from "../../ajudantes/bv_vars.js";





// Variante "com foto" da despedida — guardada como group_config
export default {
  nome: "legendasaiu2", aliases: ["setlegendasaiu2", "saiutexto2"], soGrupo: true,
  executar: async (ctx) => {
    const txt = ctx.args.join(" ").trim();
    if (!txt) {
      const atual = getLegenda(ctx.jid, "legendasaiu2", "");
      return ctx.reply(__rmd_wrap(
        `╭── 🖼️ *LEGENDA SAIU 2* ─────╮\n` +
        `├› Atual:\n├› ${atual || "_(padrão)_"}\n┃\n` +
        `├› Use: ${ctx.prefixo}legendasaiu2 <texto>\n` +
        `╰┣━━━━━━━━━━━━━━╯\n\n` +
        LISTA_VARS
      ));
    }
    setLegenda(ctx.jid, "legendasaiu2", txt);
    return ctx.reply(__rmd_wrap(`🩷 Legenda de *despedida 2* atualizada. ✅\n\n${txt}`));
  },
};
