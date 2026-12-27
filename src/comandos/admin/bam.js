import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

export default {
  nome: "bam", aliases: ["banfake", "fakeban"], soGrupo: true,
  executar: async (ctx) => {
    const alvo = ctx.getAlvo(ctx.args);
    if (!alvo) return ctx.reply(__rmd_wrap("🩷 Cite ou mencione o membro para assustar."));
    if (alvo.numero === ctx.autorNumber) return ctx.reply(__rmd_wrap("🩷 Você não pode se assustar."));

    const jid = `${alvo.numero}@s.whatsapp.net`;

    await ctx.conn.sendMessage(ctx.jid, {
      text: `@${alvo.numero} você tem 5s, diga suas últimas palavras... ⏳`,
      mentions: [jid],
    }, { quoted: ctx.msg });

    await sleep(5000);

    await ctx.conn.sendMessage(ctx.jid, {
      text: `😂 é zuera parcero @${alvo.numero}, fica tranquilo(a) 💀`,
      mentions: [jid],
    });
  },
};
