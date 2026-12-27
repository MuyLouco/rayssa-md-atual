import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { extrairPackDaMensagem } from "../../sistemas/juntarpack_core.js";
import { _juntarPackSess as _sess } from "../../sistemas/cmd_sess_store.js";

// WhatsApp não aceita pack nativo com mais de 60 figurinhas (ver addpack.js).
const LIMITE_PACK = 60;

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/dono/setpack.js                    \\
//   Parte do sistema !juntarpack (ver juntarpack.js).        \\
//   Define qual pack de figurinhas vai RECEBER as figuras    \\
//   de outro pack. Rodar de novo (citando outro pack)         \\
//   simplesmente troca o destino — não precisa "desmarcar".   \\
// ════════════════════════════════════════════════════════ \\

export default {
  nome: "setpack",
  aliases: [],
  soGrupo: false,
  executar: async (ctx) => {
    if (!ctx.eDono) return ctx.reply(__rmd_wrap("👑 Este comando é exclusivo do meu dono."));

    if (!ctx.temCitacao || !ctx.quotedMsg) {
      return ctx.reply(__rmd_wrap(
        `╭━━━ 🗂 *SETPACK*\n` +
        `├› Marque (responda) um *pack de figurinhas*\n` +
        `├› já enviado no chat e use ${ctx.prefixo}setpack\n` +
        `├› para defini-lo como o pack de destino.\n` +
        `│\n` +
        `├› Depois use ${ctx.prefixo}addpack citando outro\n` +
        `├› pack pra puxar as figuras dele pra este.\n` +
        `│\n` +
        `╰› 🩷 Rayssa MD`
      ));
    }

    await ctx.react("⏳");
    try {
      const pack = await extrairPackDaMensagem(ctx.quotedMsg);
      const buffersLimitados = pack.buffers.slice(0, LIMITE_PACK);
      const cortadas = pack.buffers.length - buffersLimitados.length;

      _sess.set(ctx.autorNumber, {
        nome:        pack.nome,
        publisher:   pack.publisher,
        description: pack.description,
        buffers:     buffersLimitados,
        criadoEm:    Date.now(),
      });

      await ctx.react("✅");
      return ctx.reply(__rmd_wrap(
        `╭━━━ 🗂 *SETPACK*\n` +
        `├› ✅ Pack de destino definido!\n` +
        `├› 📦 Nome: *${pack.nome}*\n` +
        `├› 🖼 Figuras carregadas: *${buffersLimitados.length}/${LIMITE_PACK}*` +
        `${pack.baixados < pack.total ? ` (baixei ${pack.baixados} de ${pack.total})` : ""}\n` +
        (cortadas > 0 ? `├› ⚠️ Cortei *${cortadas}* pra caber no limite do WhatsApp.\n` : "") +
        `│\n` +
        `├› Agora use ${ctx.prefixo}addpack citando o pack\n` +
        `├› que você quer somar a este.\n` +
        `│\n` +
        `╰› 🩷 Rayssa MD`
      ));
    } catch (e) {
      await ctx.react("❌");
      return ctx.reply(__rmd_wrap(
        `╭━━━ ❌ *SETPACK* • Debug\n` +
        `├› ${e.message}\n` +
        `│\n` +
        `╰› 🩷 Rayssa MD`
      ));
    }
  },
};
