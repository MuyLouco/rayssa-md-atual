import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";

export default {
  nome: "addai", aliases: ["metaai", "adicionarai"], soGrupo: true,
  executar: async (ctx) => {
    try {
      await ctx.conn.groupParticipantsUpdate(
        ctx.jid,
        ["867051314767696@bot"],
        "add"
      );
      await ctx.reply(__rmd_wrap("✅ ᴍᴇᴛᴀ ᴀɪ ꜰᴏɪ ᴀᴅɪᴄɪᴏɴᴀᴅᴀ ᴀᴏ ɢʀᴜᴘᴏ ᴄᴏᴍ sᴜᴄᴇssᴏ."));
    } catch (e) {
      console.error(e);
      await ctx.reply(__rmd_wrap("❌ ɴãᴏ ꜰᴏɪ ᴘᴏssíᴠᴇʟ ᴀᴅɪᴄɪᴏɴᴀʀ ᴀ ᴍᴇᴛᴀ ᴀɪ ᴀᴏ ɢʀᴜᴘᴏ."));
    }
  },
};
