import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";


// RAYSSA MD — comandos/dono/botoes.js
// Liga/desliga botões interativos do bot.
import { botoesAtivos, setBotoesAtivos } from "../../ajudantes/botoes.js";

export default {
  nome: "botoes",
  aliases: ["botões", "botao", "botão", "buttons", "btn"],
  executar: async (ctx) => {
    const arg = String(ctx.args?.[0] || "").toLowerCase().trim();
    if (["on", "ativar", "ligar", "1", "true"].includes(arg)) {
      setBotoesAtivos(true);
      return ctx.reply(__rmd_wrap("🩷 Botões interativos *ativados* com sucesso. ✅"));
    }
    if (["off", "desativar", "desligar", "0", "false"].includes(arg)) {
      setBotoesAtivos(false);
      return ctx.reply(__rmd_wrap("🩷 Botões interativos *desativados*. ❌"));
    }
    const estado = botoesAtivos() ? "🟢 *ATIVADOS*" : "🔴 *DESATIVADOS*";
    return ctx.reply(__rmd_wrap(
      `╭── 🩷 *BOTÕES INTERATIVOS* ────╮\n` +
      `┃\n` +
      `├› Estado atual: ${estado}\n` +
      `┃\n` +
      `├› Use:\n` +
      `├› ➜ ${ctx.prefixo}botoes on  — ativar\n` +
      `├› ➜ ${ctx.prefixo}botoes off  — desativar\n` +
      `┃\n` +
      `╰┣━━━━━━━━━━━━━━╯`
    ));
  },
};
