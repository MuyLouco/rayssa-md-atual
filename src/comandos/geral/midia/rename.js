import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { downloadContentFromMessage } from "../../../lib/baileys.js";
import { aplicarMetadados } from "../../../ajudantes/sticker_exif.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/midia/rename.js
//   Renomeia pack e autor de uma figurinha citada.
//   Uso: !rename pack/autor
// ════════════════════════════════════════════════════════

export default {
  nome: "rename",
  aliases: ["renamefig", "renamesticker"],
  executar: async (ctx) => {
    const { conn, msg, jid, temCitacao, quotedMsg } = ctx;

    const stickerMsg = quotedMsg?.stickerMessage;
    if (!temCitacao || !stickerMsg) {
      return ctx.reply(__rmd_wrap(
        `╭━━〔 ✏️ *RENAME* 〕━━╮\n` +
        `┃\n` +
        `├› 📌 Cite uma figurinha e use:\n` +
        `├› ${ctx.prefixo}rename pack/autor\n` +
        `┃\n` +
        `├› Ex: ${ctx.prefixo}rename MeuPack/MeuNome\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    const raw   = (ctx.args || []).join(" ").trim();
    const partes = raw.split("/");
    const pack   = (partes[0] || "").trim().slice(0, 60);
    const author = (partes[1] || "").trim().slice(0, 60);

    if (!pack) {
      return ctx.reply(__rmd_wrap(
        `╭━━〔 ✏️ *RENAME* 〕━━╮\n` +
        `┃\n` +
        `├› Informe pelo menos o nome do pack.\n` +
        `├› ${ctx.prefixo}rename pack/autor\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    try {
      await ctx.react("⏳");

      const stream = await downloadContentFromMessage(stickerMsg, "sticker");
      const chunks = [];
      for await (const ch of stream) chunks.push(ch);
      const buffer = Buffer.concat(chunks);
      if (!buffer.length) throw new Error("Figurinha vazia.");

      const novo = aplicarMetadados(buffer, { pack, author });

      await conn.sendMessage(
        jid,
        { sticker: novo, mimetype: "image/webp" },
        { quoted: msg }
      );

      await ctx.react("✅");
      await ctx.reply(__rmd_wrap(
        `╭━━〔 ✏️ *RENAME APLICADO* 〕━━╮\n` +
        `┃\n` +
        `├› 🗂 Pack: *${pack}*\n` +
        `├› ✍️ Autor: *${author || "—"}*\n` +
        `┃\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    } catch (e) {
      await ctx.react("❌");
      await ctx.reply(__rmd_wrap(`🩷 Não consegui renomear a figurinha.\n_(${(e.message || e).toString().slice(0, 90)})_`));
    }
  },
};
