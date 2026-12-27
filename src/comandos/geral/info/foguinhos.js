import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { listarHorarios, ehAtivo, MAX_HORARIOS } from "../../../sistemas/foguinho.js";
import { painel } from "../../../ajudantes/visual.js";


// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/info/foguinhos.js
//   Visual System v5.0 (WA-safe)
// ════════════════════════════════════════════════════════




export default {
  nome: "foguinhos",
  aliases: ["listfoguinho", "horariosfoguinho"],
  executar: async (ctx) => {
    if (!ctx.eGrupo) return ctx.reply(__rmd_wrap("🩷 use em um grupo."));
    const p = ctx.prefixo;
    const horarios = listarHorarios(ctx.jid);
    const status = ehAtivo(ctx.jid) ? "🟢 ativado" : "🔴 desativado";

    await ctx.reply(__rmd_wrap(painel({
      titulo: "HORÁRIOS DE FOGUINHO",
      emoji:  "🔥",
      header: [
        `📊 Status: ${status}`,
        `🔢 Total: ${horarios.length}/${MAX_HORARIOS}`,
      ],
      secoes: [
        {
          emoji: "⏰", titulo: "HORÁRIOS",
          itens: horarios.length ? horarios : [`_nenhum_`],
        },
        {
          emoji: "⚙️", titulo: "GERENCIAR",
          itens: [
            `${p}foguinhohora HH:MM`,
            `${p}removerfoguinho HH:MM`,
          ],
        },
      ],
    })));
  },
};
