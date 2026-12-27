import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { setBlockGrupo } from "../../../sistemas/restricoes.js";
import { comandos } from "../../handler.js";
import { box } from "../../../sistemas/box.js";






function limpar(c) { return String(c || "").toLowerCase().replace(/^!+/, ""); }

export default {
  nome: "blockcmdgp",
  executar: async (ctx) => {
    if (!ctx.eGrupo) return ctx.reply(__rmd_wrap("🩷 use em um grupo."));
    const cmd = limpar(ctx.args[0]);
    const escopo = (ctx.args[1] || "admin").toLowerCase(); // 'geral' = total
    if (!cmd) return ctx.reply(__rmd_wrap(`🩷 use: *${ctx.prefixo}blockcmdgp <comando> [geral]*`));
    if (!comandos.has(cmd)) return ctx.reply(__rmd_wrap(`🩷 comando *!${cmd}* não existe.`));

    const total = (escopo === "geral" || escopo === "all" || escopo === "total");
    setBlockGrupo(ctx.jid, cmd, total ? "all" : "admin");

    if (total) {
      await ctx.reply(__rmd_wrap(box("🚫 COMANDO BLOQUEADO", [
        "⚠️ comando:",
        `➤ !${cmd}`,
        "",
        "🔒 bloqueado neste grupo.",
      ])));
    } else {
      await ctx.reply(__rmd_wrap(box("🚫 COMANDO RESTRITO", [
        "⚡ comando:",
        `➤ !${cmd}`,
        "",
        "👑 agora apenas admins",
        "podem usar.",
      ])));
    }
  },
};
