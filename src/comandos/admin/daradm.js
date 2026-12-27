import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { toJid } from "../../ferramentas/utils.js";


// ════════════════════════════════════════════════════════ \\
//         RAYSSA MD — admin/daradm.js                     \\
//   Brincadeira: finge que promoveu a pessoa a admin,       \\
//   mas NÃO promove de verdade. Apenas zoeira visual.       \\
// ════════════════════════════════════════════════════════ \\



export default {
  nome: "daradm",
  aliases: ["fakeadm", "fakepromover"],
  soGrupo: true,

  executar: async (ctx) => {
    const alvo = ctx.getAlvo(ctx.args);
    if (!alvo)
      return ctx.reply(__rmd_wrap(
        `╭── 🤡 *DAR ADM (FAKE)* ┣━━━━━━━━━━━━━━╮\n` +
        `├› Marque ou responda a pessoa que\n` +
        `├› vai "virar admin" (de mentirinha).\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));

    const jidAlvo = alvo.jid || toJid(alvo.numero);

    await ctx.conn.sendMessage(ctx.jid || ctx.from, {
      text:
        `🤡 *CONGRATULAÇÕES!* 🎉\n` +
        `├› @${alvo.numero} agora é admin do grupo!\n` +
        `╰› 👑 Use seus novos poderes com sabedoria...\n\n` +
        `_psc, mentira, você não tem poder nenhum 🤣🤣_`,
      mentions: [jidAlvo],
    }, { quoted: ctx.msg });
  },
};
