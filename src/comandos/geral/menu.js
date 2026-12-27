import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { modoTexto } from "../../ajudantes/sessao_escolha.js";
import { getFotoMenu } from "../../ajudantes/menu_foto.js";

// RAYSSA MD — menu principal
// Visual aprovado: identidade forte no cabeçalho e menus estilizados.

const fallbackItem = (emoji, nome, cmd) => `𓆩${emoji}𓆪 ${nome}  •  ${cmd}`;

function buildTexto(ctx) {
  const p = ctx.prefixo;
  const linhas = [
    `╭┈ׅׄ┉━━፝֟━̷━𑁁━༺🩷༻━𑁁━፝֟━̷━━┉ֹׅ┈╮`,
    `             *RAYSSA MD*`,
    `╰┈ׅׄ┉━━፝֟━̷━𑁁━༺🩷༻━𑁁━፝֟━̷━━┉ֹׅ┈╯`,
    ``,
    fallbackItem("🩷", "MENU GERAL", `${p}menugeral`),
    fallbackItem("🎭", "MENU BRINCADEIRAS", `${p}menubrincadeiras`),
    fallbackItem("📥", "MENU DOWNLOADS", `${p}menudownloads`),
  ];
  if (ctx.eAdminBot || ctx.eAdminGrupo || ctx.eDono)
    linhas.push(fallbackItem("🛡️", "MENU ADM", `${p}menuadm`));
  linhas.push(
    fallbackItem("⚔️", "MENU RPG", `${p}menurpg`),
    fallbackItem("💎", "MENU VIP", `${p}menuvip`),
  );
  if (ctx.eDono) linhas.push(fallbackItem("👑", "MENU DONO", `${p}menudono`));
  return linhas.join("\n");
}

export default {
  nome: "menu",
  aliases: ["m", "ajuda", "help", "cmds", "start", "inicio", "menus"],
  semPrefixo: true,

  executar: async (ctx) => {
    const p = ctx.prefixo;
    const texto = buildTexto(ctx);

    const fotoSalva = getFotoMenu("menu");
    let imgBuffer = null, imgMime = "image/jpeg";
    if (fotoSalva?.startsWith("data:")) {
      try {
        const [hdr, b64] = fotoSalva.split(",");
        imgMime = hdr.match(/:(.*?);/)?.[1] || "image/jpeg";
        imgBuffer = Buffer.from(b64, "base64");
      } catch {}
    }

    if (modoTexto(ctx)) {
      if (imgBuffer) {
        try {
          await ctx.conn.sendMessage(ctx.from, { image: imgBuffer, mimetype: imgMime, caption: texto }, { quoted: ctx.msg });
          return;
        } catch {}
      }
      return ctx.reply(__rmd_wrap(texto));
    }

    const rows = [
      { title: "𓆩🩷𓆪 𝐌𝐄𝐍𝐔 𝐆𝐄𝐑𝐀𝐋", id: `${p}menugeral` },
      { title: "𓆩🎭𓆪 𝐌𝐄𝐍𝐔 𝐁𝐑𝐈𝐍𝐂𝐀𝐃𝐄𝐈𝐑𝐀𝐒", id: `${p}menubrincadeiras` },
      { title: "𓆩📥𓆪 𝐌𝐄𝐍𝐔 𝐃𝐎𝐖𝐍𝐋𝐎𝐀𝐃𝐒", id: `${p}menudownloads` },
    ];
    if (ctx.eAdminBot || ctx.eAdminGrupo || ctx.eDono)
      rows.push({ title: "𓆩🛡️𓆪 𝐌𝐄𝐍𝐔 𝐀𝐃𝐌", id: `${p}menuadm` });
    rows.push(
      { title: "𓆩⚔️𓆪 𝐌𝐄𝐍𝐔 𝐑𝐏𝐆", id: `${p}menurpg` },
      { title: "𓆩💎𓆪 𝐌𝐄𝐍𝐔 𝐕𝐈𝐏", id: `${p}menuvip` },
    );
    if (ctx.eDono) rows.push({ title: "𓆩👑𓆪 𝐌𝐄𝐍𝐔 𝐃𝐎𝐍𝐎", id: `${p}menudono` });

    const bodyText =
      `╭┈ׅׄ┉━━፝֟━̷━𑁁━༺🩷༻━𑁁━፝֟━̷━━┉ֹׅ┈╮\n` +
      `             *RAYSSA MD*\n` +
      `╰┈ׅׄ┉━━፝֟━̷━𑁁━༺🩷༻━𑁁━፝֟━̷━━┉ֹׅ┈╯`;

    const interactivePayload = {
      title: bodyText,
      nativeFlowMessage: {
        messageParamsJson: JSON.stringify({
          bottom_sheet: { in_thread_buttons_limit: 1, list_title: "Menus", button_title: "Selecionar" },
        }),
        buttons: [
          { name: "single_select", buttonParamsJson: JSON.stringify({
            title: "𓆩🎀𓆪 𝐀𝐁𝐑𝐈𝐑 𝐌𝐄𝐍𝐔𝐒",
            sections: [{ title: "RAYSSA MD", rows }],
          }) },
          { name: "cta_url", buttonParamsJson: JSON.stringify({
            display_text: "𓆩🩷𓆪 𝐂𝐀𝐍𝐀𝐋 𝐑𝐀𝐘𝐒𝐒𝐀",
            url: "https://whatsapp.com/channel/0029VbCgMKaJf05bWO0Twd19",
          }) },
        ],
      },
    };
    if (imgBuffer) interactivePayload.image = imgBuffer;

    try {
      await ctx.conn.sendMessage(ctx.jid || ctx.from, { interactiveMessage: interactivePayload }, { quoted: ctx.msg });
    } catch {
      if (imgBuffer) {
        try {
          await ctx.conn.sendMessage(ctx.from, { image: imgBuffer, mimetype: imgMime, caption: texto }, { quoted: ctx.msg });
          return;
        } catch {}
      }
      return ctx.reply(__rmd_wrap(texto));
    }
  },
};
