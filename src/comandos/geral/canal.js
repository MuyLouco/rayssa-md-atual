import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { enviarBotoes, enviarBottomSheet, btn } from "../../ajudantes/botoes.js";
import { modoTexto } from "../../ajudantes/sessao_escolha.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/canal.js
//   Envia o link do canal oficial da Rayssa MD
// ════════════════════════════════════════════════════════

const CANAL_URL = "https://whatsapp.com/channel/0029VbCgMKaJf05bWO0Twd19";

export default {
  nome: "canal",
  aliases: ["canalrayssa", "canaloficial"],
  semPrefixo: false,

  executar: async (ctx) => {
    const texto =
      `╭━━━ 🌐 *CANAL OFICIAL*\n` +
      `├› 🩷 Rayssa MD\n` +
      `├› Acompanhe novidades, atualizações\n` +
      `├› e bastidores do bot.\n` +
      `╰› `;

    // iOS / sem botões → só texto com link
    if (modoTexto(ctx)) {
      return ctx.reply(__rmd_wrap(`${texto}\n├› 🌐 ${CANAL_URL}`));
    }

    // Envia via nativeFlowMessage — mesmo padrão do menu
    try {
      await ctx.conn.sendMessage(ctx.jid || ctx.from, {
        interactiveMessage: {
          title:  texto,
          footer: `_© Muylouco Labs · Rayssa MD 🩷_`,
          nativeFlowMessage: {
            messageParamsJson: JSON.stringify({
              bottom_sheet: { in_thread_buttons_limit: 1, list_title: 'Canal', button_title: 'Abrir' },
            }),
            buttons: [
              { name: 'cta_url', buttonParamsJson: JSON.stringify({ display_text: '🌐 Acessar Canal Rayssa', url: CANAL_URL }) },
            ],
          },
        },
      }, { quoted: ctx.msg });
    } catch {
      await ctx.reply(__rmd_wrap(`${texto}\n├› 🌐 ${CANAL_URL}`));
    }
  },
};
