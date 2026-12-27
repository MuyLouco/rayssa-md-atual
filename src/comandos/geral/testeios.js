import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { botoesAtivos, enviarBotoes, btn } from "../../ajudantes/botoes.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/geral/testeios.js                 \\
//   Comando oculto (não aparece em nenhum menu).            \\
//   Só funciona em dispositivos iOS — testa botão quick.    \\
// ════════════════════════════════════════════════════════ \\

export default {
  nome: "testeios",
  aliases: ["testeiosconfirma"],
  desc: "Teste de botão iOS",
  categoria: "oculto",

  async executar(ctx) {
    const ehIPhone = ctx.dispositivo === "iPhone 🍎";

    if (!ehIPhone) {
      return; // não responde nada fora do iOS
    }

    // Clique no botão → confirma
    if (ctx.comandoNome === "testeiosconfirma") {
      return ctx.reply(__rmd_wrap("✅ teste de iOS funcionou"));
    }

    // Primeira chamada → manda mensagem com botão
    const texto = __rmd_wrap("🍎 Teste de botão para iOS.\nClique no botão abaixo:");

    if (botoesAtivos()) {
      await enviarBotoes(ctx, {
        body:   texto,
        footer: "🩷 Rayssa MD",
        botoes: [
          btn.quick("🧪 Testar", `${ctx.prefixo}testeiosconfirma`),
        ],
      }).catch(() => ctx.reply(texto));
    } else {
      await ctx.reply(texto);
    }
  },
};
