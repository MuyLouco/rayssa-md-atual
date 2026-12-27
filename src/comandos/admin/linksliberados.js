import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { listarLinksLiberados } from "../../sistemas/link_liberado.js";
import { hasAntilink, getAnti } from "../../banco/db.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/admin/linksliberados.js         \\
//   Exibe os links/domínios liberados no grupo atual.    \\
// ════════════════════════════════════════════════════════ \\

function _antilinkAtivo(jid) {
  const modo = getAnti(jid, "link");
  return (modo && modo !== "off") || hasAntilink(jid);
}

export default {
  nome: "linksliberados",
  aliases: ["linkslivres", "verlinks", "freelinks"],
  soGrupo: true,
  executar: async (ctx) => {
    const ativo = _antilinkAtivo(ctx.jid);
    const lista = listarLinksLiberados(ctx.jid);

    if (!ativo) {
      return ctx.reply(__rmd_wrap(
        `╭── 🔗 *LINKS LIBERADOS* ┣━━━━━━━━━━━━━━╮\n` +
        `├› ℹ️ O antilink está *desativado* neste grupo.\n` +
        `├› Todos os links são permitidos.\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    if (lista.length === 0) {
      return ctx.reply(__rmd_wrap(
        `╭── 🔗 *LINKS LIBERADOS* ┣━━━━━━━━━━━━━━╮\n` +
        `├› Antilink: ✅ Ativo\n` +
        `├› Nenhum link liberado — todos os links são bloqueados.\n` +
        `├› Use ${ctx.prefixo}liberarlink para liberar plataformas.\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    const itens = lista.map(d => `├›   ◈ ${d}`).join("\n");

    return ctx.reply(__rmd_wrap(
      `╭── 🔗 *LINKS LIBERADOS* ┣━━━━━━━━━━━━━━╮\n` +
      `├› Antilink: ✅ Ativo\n` +
      `├› Os seguintes domínios são permitidos:\n` +
      `${itens}\n` +
      `├›\n` +
      `├› _Membros podem enviar links dessas_\n` +
      `├› _plataformas sem punição._\n` +
      `╰┣━━━━━━━━━━━━━━╯`
    ));
  },
};
