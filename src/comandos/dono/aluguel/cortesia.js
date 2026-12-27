import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { autorizarNovaCortesia } from "../../../sistemas/aluguel.js";
import { extractNumber } from "../../../ferramentas/utils.js";
import { card } from "../../../ajudantes/visual.js";


// ════════════════════════════════════════════════════════
//   RAYSSA MD — dono/aluguel/cortesia.js
//   Autoriza um usuário a usar a cortesia novamente.
//   Uso: !cortesia <numero_da_pessoa>
// ════════════════════════════════════════════════════════





export default {
  nome: "cortesia",
  aliases: ["freetrial", "addcortesia"],
  apenasDono: true,

  executar: async (ctx) => {
    if (!ctx.eDono) return ctx.reply(__rmd_wrap("🩷 Apenas o *dono* pode liberar cortesia."));

    const { args } = ctx;

    if (!args[0]) {
      return ctx.reply(__rmd_wrap(
        `╭── 🎁 *CORTESIA — COMO USAR* ──╮\n` +
        `┃\n` +
        `├› *!cortesia <numero>*\n` +
        `┃\n` +
        `├› Autoriza a pessoa a usar a\n` +
        `├› cortesia de 24h novamente.\n` +
        `┃\n` +
        `├› Após isso, a pessoa vai ao\n` +
        `├› PV do bot e usa *!cortesia*.\n` +
        `┃\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    const num = extractNumber(args[0]);
    if (!num || num.length < 8) {
      return ctx.reply(__rmd_wrap("🩷 Número inválido. Ex: `!cortesia 5511999999999`"));
    }

    const userJid = `${num}@s.whatsapp.net`;
    autorizarNovaCortesia(userJid);

    // Avisa o dono
    await ctx.reply(__rmd_wrap(card({
      titulo: "CORTESIA AUTORIZADA",
      emoji:  "🎁",
      linhas: [
        `👤 Usuário: wa.me/${num}`,
        ``,
        `✅ Autorizado! A pessoa pode ir ao`,
        `PV do bot e usar *!cortesia* para`,
        `ativar as 24h gratuitas.`,
      ],
    })));

    // Avisa o usuário no PV
    try {
      await ctx.conn.sendMessage(userJid, {
        text:
          `╭── 🎁 *CORTESIA LIBERADA* ─────╮\n` +
          `┃\n` +
          `├› O dono liberou uma nova\n` +
          `├› cortesia de *24h* para você!\n` +
          `┃\n` +
          `├› Envie *!cortesia* aqui no PV\n` +
          `├› para ativar. 🩷\n` +
          `┃\n` +
          `╰┣━━━━━━━━━━━━━━╯`,
      });
    } catch {}
  },
};
