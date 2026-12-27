import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { setRgTake, getRgTake, rmRgTake } from "../../../sistemas/rgtake.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/geral/midia/rgtake.js            \\
//   Registra um nome fixo para o !take (e o atalho "t").    \\
//   Uso: !rgtake Nome   |   !rgtake remover   |   !rgtake    \\
// ════════════════════════════════════════════════════════ \\

export default {
  nome: "rgtake",
  aliases: ["registrartake", "settake"],
  executar: async (ctx) => {
    const raw = (ctx.args || []).join(" ").trim();

    if (!raw) {
      const atual = getRgTake(ctx.autorNumber);
      return ctx.reply(__rmd_wrap(
        `╭━━〔 🏷️ *RGTAKE* 〕━━╮\n` +
        `┃\n` +
        (atual
          ? `├› Nome fixo atual: *${atual}*\n`
          : `├› Você ainda não tem um nome fixo registrado.\n`) +
        `┃\n` +
        `├› ${ctx.prefixo}rgtake Nome — registra/atualiza\n` +
        `├› ${ctx.prefixo}rgtake remover — apaga o nome fixo\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    if (["remover", "apagar", "limpar", "off"].includes(raw.toLowerCase())) {
      rmRgTake(ctx.autorNumber);
      return ctx.reply(__rmd_wrap(
        `╭━━〔 🏷️ *RGTAKE* 〕━━╮\n` +
        `┃\n` +
        `├› Nome fixo removido. O !take voltará a usar seu nome de perfil.\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    const nome = raw.slice(0, 60);
    setRgTake(ctx.autorNumber, nome);

    await ctx.reply(__rmd_wrap(
      `╭━━〔 🏷️ *RGTAKE* 〕━━╮\n` +
      `┃\n` +
      `├› Nome fixo registrado: *${nome}*\n` +
      `├› Agora o ${ctx.prefixo}take (e o atalho "t") vão usar esse nome\n` +
      `├› sempre que você não digitar um nome diferente.\n` +
      `╰┣━━━━━━━━━━━━━━╯`
    ));
  },
};
