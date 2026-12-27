import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { getConfig, setConfig } from "../../banco/db.js";


// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/dono/visualizar.js              \\
//   Liga/desliga leitura automática de mensagens           \\
//   (tiquinho azul em todo mundo que mandar pro bot)       \\
// ════════════════════════════════════════════════════════ \\



export default {
  nome: "visualizar",
  aliases: ["visu", "autoread", "lermsg"],
  executar: async (ctx) => {
    const arg = (ctx.args[0] || "").toLowerCase();
    const atual = getConfig("auto_visualizar", "off");

    // Sem argumento → mostra status atual
    if (!arg) {
      return ctx.reply(__rmd_wrap(
        `╭── 👁️ *VISUALIZAR* ┣━━━━━━━━━━━━━━╮\n` +
        `┃\n` +
        `├› Status: ${atual === "on" ? "✅ Ativado" : "❌ Desativado"}\n` +
        `┃\n` +
        `├› Quando ativo, o bot marca\n` +
        `├› toda mensagem como lida\n` +
        `├› assim que chega (tique azul).\n` +
        `┃\n` +
        `├› ${ctx.prefixo}visualizar 1   → ativar\n` +
        `├› ${ctx.prefixo}visualizar 0  → desativar\n` +
        `┃\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    if (arg === "1") {
      setConfig("auto_visualizar", "on");
      return ctx.reply(__rmd_wrap(
        `╭── 👁️ *VISUALIZAR ATIVADO* ─╮\n` +
        `┃\n` +
        `├› ✅ O bot agora marca toda\n` +
        `├› mensagem como lida.\n` +
        `├› Quem mandar vê o 🔵 azul.\n` +
        `┃\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    if (arg === "0") {
      setConfig("auto_visualizar", "off");
      return ctx.reply(__rmd_wrap(
        `╭── 👁️ *VISUALIZAR DESATIVADO* ╮\n` +
        `┃\n` +
        `├› ❌ Leitura automática\n` +
        `├› desativada.\n` +
        `┃\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    return ctx.reply(__rmd_wrap(`🩷 Use: \`${ctx.prefixo}visualizar 1\` ou \`${ctx.prefixo}visualizar 0\``));
  },
};
