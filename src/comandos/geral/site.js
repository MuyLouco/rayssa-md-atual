import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { modoTexto } from "../../ajudantes/sessao_escolha.js";

const SITE_URL = "https://rayssamd.shop";

export default {
  nome: "site",
  aliases: ["rayssasite", "siterayssa", "siteoficial"],
  semPrefixo: false,

  executar: async (ctx) => {
    const texto =
      `╭━━━ 🌐 *SITE OFICIAL*\n` +
      `├› 🩷 Rayssa MD\n` +
      `├› Painel, área do membro, loja,\n` +
      `├› carteira, suporte e muito mais.\n` +
      `╰› `;

    if (modoTexto(ctx)) {
      return ctx.reply(__rmd_wrap(`${texto}\n├› 🌐 ${SITE_URL}`));
    }

    try {
      await ctx.conn.sendMessage(ctx.jid || ctx.from, {
        interactiveMessage: {
          title: texto,
          footer: `_© Muylouco Labs · Rayssa MD 🩷_`,
          nativeFlowMessage: {
            messageParamsJson: JSON.stringify({
              bottom_sheet: { in_thread_buttons_limit: 1, list_title: 'Site', button_title: 'Abrir' },
            }),
            buttons: [
              { name: 'cta_url', buttonParamsJson: JSON.stringify({ display_text: '🌐 Acessar site da Rayssa', url: SITE_URL }) },
            ],
          },
        },
      }, { quoted: ctx.msg });
    } catch {
      await ctx.reply(__rmd_wrap(`${texto}\n├› 🌐 ${SITE_URL}`));
    }
  },
};
