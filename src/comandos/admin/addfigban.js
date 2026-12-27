import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { setFigbanSticker, hashWebp } from "../../sistemas/figban.js";

// ════════════════════════════════════════════════════════ \\
//   !addfigban — cadastra a figurinha de banimento.       \\
//   Uso: marque uma figurinha com o comando.              \\
// ════════════════════════════════════════════════════════ \\

export default {
  nome: "addfigban",
  aliases: ["setfigban", "registrarfigban"],
  soGrupo: true,
  executar: async (ctx) => {
    if (!ctx.eAdminBot && !ctx.eAdminGrupo && !ctx.eDono)
      return ctx.reply(__rmd_wrap("🛡️ Este comando é exclusivo para administradores."));

    const p = ctx.prefixo;

    // Precisa estar marcando uma figurinha
    const qMsg = ctx.quotedMsg;
    const stickerNode = qMsg?.stickerMessage || qMsg?.ephemeralMessage?.message?.stickerMessage;
    if (!stickerNode) {
      return ctx.reply(__rmd_wrap(
        `╭── 🚫 *ADDFIGBAN* ┣━━━━━━━━━━━━━━╮\n` +
        `├› Marque uma *figurinha* e use\n` +
        `├› *${p}addfigban* para cadastrá-la\n` +
        `├› como a figurinha de banimento.\n` +
        `┃\n` +
        `├› 📖 Depois ative com *${p}banfig 1*.\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    try {
      const { downloadMediaMessage } = await import("@systemzero/baileys");
      const buffer = await downloadMediaMessage(
        { message: { stickerMessage: stickerNode }, key: ctx.msg.key },
        "buffer", {}, { reuploadRequest: ctx.conn.updateMediaMessage }
      );
      if (!buffer) throw new Error("download falhou");

      const h = hashWebp(buffer);
      if (!h) throw new Error("hash falhou");

      setFigbanSticker(ctx.jid, h);
      return ctx.reply(__rmd_wrap(
        `╭── ✅ *FIGBAN* ┣━━━━━━━━━━━━━━╮\n` +
        `├› Figurinha cadastrada!\n` +
        `├› Sistema FIGBAN ativado.\n` +
        `┃\n` +
        `├› Agora qualquer admin pode\n` +
        `├› marcar a msg de um usuário\n` +
        `├› com essa figurinha pra banir.\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    } catch (e) {
      return ctx.reply(__rmd_wrap(`🩷 Erro ao cadastrar a figurinha: ${e.message}`));
    }
  },
};
