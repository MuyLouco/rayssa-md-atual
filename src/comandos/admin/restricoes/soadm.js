import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { setSoadm, isSoadm } from "../../../sistemas/restricoes.js";
import { box } from "../../../sistemas/box.js";





export default {
  nome: "soadm",
  aliases: ["soadmin"],
  executar: async (ctx) => {
    if (!ctx.eGrupo) return ctx.reply(__rmd_wrap("🩷 use em um grupo."));
    const arg = (ctx.args[0] || "").toLowerCase();
    let on;
    if (arg === "1")  on = true;
    else if (arg === "0") on = false;
    else on = !isSoadm(ctx.jid);

    setSoadm(ctx.jid, on);
    if (on) {
      await ctx.reply(__rmd_wrap(box("👑 MODO ADMIN", [
        "⚠️ somente admins",
        "podem usar comandos",
        "neste grupo.",
      ])));
    } else {
      await ctx.reply(__rmd_wrap(box("✅ MODO ADMIN", [
        "🩷 comandos liberados",
        "para todos novamente.",
      ])));
    }
  },
};
