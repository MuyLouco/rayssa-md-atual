import { apagarMensagem } from "../../ferramentas/grupo.js";



export default {
  nome: "dam", aliases: [], soGrupo: true, precisaBotAdmin: true,
  executar: async (ctx) => {
    if (!ctx.temCitacao)
      return;

    // Apaga a mensagem citada
    await apagarMensagem(ctx.conn, ctx.jid, ctx.quotedId, ctx.quotedParticipant);

    // Apaga a própria mensagem de quem usou o !dam
    await apagarMensagem(ctx.conn, ctx.jid, ctx.msg.key.id, ctx.autorJid);
  },
};
