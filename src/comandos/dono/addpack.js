import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { extrairPackDaMensagem } from "../../sistemas/juntarpack_core.js";
import { _juntarPackSess as _sess } from "../../sistemas/cmd_sess_store.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/dono/addpack.js                    \\
//   Parte do sistema !juntarpack (ver juntarpack.js).        \\
//   Puxa as figuras do pack CITADO na mensagem e envia       \\
//   tudo junto (destino + citado) como um novo pack, no      \\
//   lugar do pack que foi definido com !setpack.             \\
//   Pode ser chamado várias vezes seguidas pra ir somando     \\
//   mais packs no mesmo destino.                              \\
// ════════════════════════════════════════════════════════ \\

// WhatsApp não aceita pack nativo com mais de 60 figurinhas — em vez de
// deixar o sendMessage estourar com erro cru, a gente trava aqui e avisa.
const LIMITE_PACK = 60;

export default {
  nome: "addpack",
  aliases: [],
  soGrupo: false,
  executar: async (ctx) => {
    if (!ctx.eDono) return ctx.reply(__rmd_wrap("👑 Este comando é exclusivo do meu dono."));

    const alvo = _sess.get(ctx.autorNumber);
    if (!alvo) {
      return ctx.reply(__rmd_wrap(
        `╭━━━ 🗂 *ADDPACK*\n` +
        `├› Nenhum pack de destino definido ainda.\n` +
        `├› Use primeiro ${ctx.prefixo}setpack citando\n` +
        `├› o pack que vai receber as figuras.\n` +
        `│\n` +
        `╰› 🩷 Rayssa MD`
      ));
    }

    if (!ctx.temCitacao || !ctx.quotedMsg) {
      return ctx.reply(__rmd_wrap(
        `╭━━━ 🗂 *ADDPACK*\n` +
        `├› Marque (responda) o pack de onde as\n` +
        `├› figuras serão puxadas e use ${ctx.prefixo}addpack.\n` +
        `│\n` +
        `├› 🎯 Destino atual: *${alvo.nome}* (${alvo.buffers.length} figs)\n` +
        `│\n` +
        `╰› 🩷 Rayssa MD`
      ));
    }

    if (alvo.buffers.length >= LIMITE_PACK) {
      return ctx.reply(__rmd_wrap(
        `╭━━━ 🗂 *ADDPACK*\n` +
        `├› 🎯 *${alvo.nome}* já está no limite do WhatsApp:\n` +
        `├› *${alvo.buffers.length}/${LIMITE_PACK}* figurinhas.\n` +
        `├› Use ${ctx.prefixo}setpack num pack diferente\n` +
        `├› pra começar um destino novo.\n` +
        `│\n` +
        `╰› 🩷 Rayssa MD`
      ));
    }

    await ctx.react("⏳");
    try {
      const origem = await extrairPackDaMensagem(ctx.quotedMsg);

      const espacoLivre = LIMITE_PACK - alvo.buffers.length;
      const paraAdicionar = origem.buffers.slice(0, espacoLivre);
      const descartadasPorLimite = origem.buffers.length - paraAdicionar.length;

      alvo.buffers.push(...paraAdicionar);
      _sess.set(ctx.autorNumber, alvo);

      await ctx.react("🚀");
      await ctx.conn.sendMessage(ctx.jid, {
        cover:       alvo.buffers[0],
        stickers:    alvo.buffers.map((b) => ({ data: b, emojis: ["🩷"] })),
        name:        alvo.nome,
        publisher:   alvo.publisher,
        description: alvo.description || "",
      }, { quoted: ctx.msg });

      await ctx.react("✅");
      return ctx.reply(__rmd_wrap(
        `╭━━━ ✅ *ADDPACK* — Mesclado!\n` +
        `├› 📦 Pack destino: *${alvo.nome}*\n` +
        `├› ➕ Adicionadas: *${paraAdicionar.length}* de "*${origem.nome}*"` +
        `${origem.baixados < origem.total ? ` (baixei ${origem.baixados} de ${origem.total})` : ""}\n` +
        (descartadasPorLimite > 0
          ? `├› ⚠️ *${descartadasPorLimite}* figura(s) do pack de origem\n├› ficaram de fora — o WhatsApp só aceita\n├› ${LIMITE_PACK} por pack.\n`
          : "") +
        `├› 🖼 Total agora: *${alvo.buffers.length}/${LIMITE_PACK}* figuras\n` +
        `│\n` +
        `├› O pack enviado acima já vem com tudo junto.\n` +
        `├› Pode usar ${ctx.prefixo}addpack de novo pra\n` +
        `├› somar mais um pack no mesmo destino (até o limite).\n` +
        `│\n` +
        `╰› 🩷 Rayssa MD`
      ));
    } catch (e) {
      await ctx.react("❌");
      return ctx.reply(__rmd_wrap(
        `╭━━━ ❌ *ADDPACK* • Debug\n` +
        `├› ${e.message}\n` +
        `│\n` +
        `╰› 🩷 Rayssa MD`
      ));
    }
  },
};
