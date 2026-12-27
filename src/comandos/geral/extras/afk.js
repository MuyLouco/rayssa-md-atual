import { setAfk } from "../../../sistemas/afk.js";

export default {
  nome: "afk",
  aliases: ["ausente"],
  executar: async (ctx) => {
    const motivo = (ctx.args || []).join(" ").trim();
    setAfk(ctx.autorNumber, motivo || "", null);
    const motivoTxt = motivo || "Motivos não esclarecidos.";
    await ctx.conn.sendMessage(ctx.jid, {
      text: `💤 @${ctx.autorNumber} agora está AFK.\n\nMotivo: *${motivoTxt}*`,
      mentions: [ctx.autorJid],
    }, { quoted: ctx.msg });
  },
};
