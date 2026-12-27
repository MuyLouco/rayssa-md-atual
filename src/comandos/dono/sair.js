import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { sairGrupo } from "../../ferramentas/grupo.js";



export default {
  nome: "sair", aliases: ["sairgrupo", "tchau", "leave"], soGrupo: true,
  executar: async (ctx) => {
    // Categoria "dono" — handler já bloqueia. Mantemos a checagem como
    // defesa em profundidade para casos de chamada direta/refactor.
    if (!ctx.eDono) return ctx.reply(__rmd_wrap("🩷 Apenas o *dono do bot* pode mandar o bot sair."));
    await sairGrupo(ctx.conn, ctx.jid);
  },
};
