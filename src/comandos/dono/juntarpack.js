import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/dono/juntarpack.js                 \\
//   Comando "guarda-chuva" do sistema de juntar packs.       \\
//   Usado sozinho (sem nada na frente) só mostra as           \\
//   instruções de como usar !setpack + !addpack.              \\
// ════════════════════════════════════════════════════════ \\

export default {
  nome: "juntarpack",
  aliases: ["mergepack", "juntapack"],
  soGrupo: false,
  executar: async (ctx) => {
    if (!ctx.eDono) return ctx.reply(__rmd_wrap("👑 Este comando é exclusivo do meu dono."));

    const p = ctx.prefixo;
    return ctx.reply(__rmd_wrap(
      `╭━━━ 🗂 *JUNTARPACK* — Sistema\n` +
      `├› Junta as figuras de um pack dentro de\n` +
      `├› outro pack já enviado no chat.\n` +
      `│\n` +
      `├› 1️⃣ ${p}setpack _(citando um pack)_\n` +
      `├›     Define o pack de *destino* — o que\n` +
      `├›     vai receber as novas figuras.\n` +
      `│\n` +
      `├› 2️⃣ ${p}addpack _(citando outro pack)_\n` +
      `├›     Puxa as figuras do pack citado e\n` +
      `├›     envia tudo junto no pack setado.\n` +
      `│\n` +
      `├› 💡 Pode repetir ${p}addpack quantas vezes\n` +
      `├› quiser pra somar mais packs no mesmo\n` +
      `├› destino. Usar ${p}setpack de novo troca o\n` +
      `├› destino direto — não precisa "desmarcar".\n` +
      `│\n` +
      `╰› 🩷 Rayssa MD`
    ));
  },
};
