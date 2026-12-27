import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import {
  liberarLink,
  bloquearLink,
  listarLinksLiberados,
  limparLinksLiberados,
  PLATAFORMAS_LISTA,
} from "../../sistemas/link_liberado.js";
import { hasAntilink, getAnti } from "../../banco/db.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/admin/liberarlink.js            \\
//   Libera ou bloqueia plataformas específicas mesmo     \\
//   com antilink ativo.                                  \\
//   Uso: !liberarlink <plataforma|domínio|off|lista>     \\
// ════════════════════════════════════════════════════════ \\

function _antilinkAtivo(jid) {
  const modo = getAnti(jid, "link");
  return (modo && modo !== "off") || hasAntilink(jid);
}

export default {
  nome: "liberarlink",
  aliases: ["liberalink", "linklivre", "freelink"],
  soGrupo: true,
  executar: async (ctx) => {
    const arg = (ctx.args[0] || "").toLowerCase().trim();

    // Sem argumento → mostra ajuda
    if (!arg) {
      const plats = PLATAFORMAS_LISTA.map(p => `  ◈ ${p}`).join("\n");
      const ativo = _antilinkAtivo(ctx.jid);
      return ctx.reply(__rmd_wrap(
        `╭── 🔗 *LIBERAR LINK* ┣━━━━━━━━━━━━━━╮\n` +
        `├› Permite enviar links de plataformas\n` +
        `├› específicas mesmo com antilink ativo.\n` +
        `├› Antilink: ${ativo ? "✅ Ativo" : "❌ Inativo"}\n` +
        `┣━━━━━━━━━━━━━━\n` +
        `├› *Usos:*\n` +
        `├›   ${ctx.prefixo}liberarlink tiktok\n` +
        `├›   ${ctx.prefixo}liberarlink tiktok off    _→ remove_\n` +
        `├›   ${ctx.prefixo}liberarlink off           _→ limpa tudo_\n` +
        `├›   ${ctx.prefixo}liberarlink lista         _→ ver ativas_\n` +
        `├›   ${ctx.prefixo}liberarlink dominio.com   _→ personalizado_\n` +
        `┣━━━━━━━━━━━━━━\n` +
        `├› *Plataformas disponíveis:*\n` +
        `${plats}\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    // !liberarlink lista → mostra liberados
    if (arg === "lista") {
      const lista = listarLinksLiberados(ctx.jid);
      if (lista.length === 0) {
        return ctx.reply(__rmd_wrap(
          `╭── 🔗 *LINKS LIBERADOS* ┣━━━━━━━━━━━━━━╮\n` +
          `├› Nenhum domínio liberado neste grupo.\n` +
          `╰┣━━━━━━━━━━━━━━╯`
        ));
      }
      const itens = lista.map(d => `  ◈ ${d}`).join("\n");
      return ctx.reply(__rmd_wrap(
        `╭── 🔗 *LINKS LIBERADOS* ┣━━━━━━━━━━━━━━╮\n` +
        `${itens}\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    // !liberarlink off → limpa tudo
    if (arg === "off" && !ctx.args[1]) {
      limparLinksLiberados(ctx.jid);
      return ctx.reply(__rmd_wrap(
        `╭── 🔗 *LIBERAR LINK* ┣━━━━━━━━━━━━━━╮\n` +
        `├› Todos os links liberados foram removidos.\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    // !liberarlink <plataforma> off → remove específico
    const segundo = (ctx.args[1] || "").toLowerCase().trim();
    if (segundo === "off" || segundo === "remove" || segundo === "rm") {
      const r = bloquearLink(ctx.jid, arg);
      if (!r) {
        return ctx.reply(__rmd_wrap(
          `╭── ❌ *LIBERAR LINK* ┣━━━━━━━━━━━━━━╮\n` +
          `├› Plataforma/domínio inválido: *${arg}*\n` +
          `╰┣━━━━━━━━━━━━━━╯`
        ));
      }
      return ctx.reply(__rmd_wrap(
        `╭── 🔗 *LIBERAR LINK* ┣━━━━━━━━━━━━━━╮\n` +
        `├› ❌ *${r.apelido}* removido dos liberados.\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    // !liberarlink <plataforma> → adiciona
    const r = liberarLink(ctx.jid, arg);
    if (!r) {
      return ctx.reply(__rmd_wrap(
        `╭── ❌ *LIBERAR LINK* ┣━━━━━━━━━━━━━━╮\n` +
        `├› Plataforma/domínio inválido: *${arg}*\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    const ativo = _antilinkAtivo(ctx.jid);
    const aviso = !ativo
      ? `\n├› ⚠️ _Antilink inativo — todos os links já passam._`
      : "";

    return ctx.reply(__rmd_wrap(
      `╭── 🔗 *LIBERAR LINK* ┣━━━━━━━━━━━━━━╮\n` +
      `├› ✅ *${r.apelido}* liberado neste grupo!\n` +
      `├› Membros podem enviar links desta plataforma\n` +
      `├› mesmo com antilink ativo.${aviso}\n` +
      `╰┣━━━━━━━━━━━━━━╯`
    ));
  },
};
