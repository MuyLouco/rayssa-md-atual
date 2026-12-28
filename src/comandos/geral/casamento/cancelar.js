import { db } from "../../../banco/relacionamentos.js";
import { toJid } from "../../../ferramentas/utils.js";




const R = {
  pedidoDoAutor: db.prepare(`SELECT * FROM pedidos_rel WHERE de = ? ORDER BY criado_at DESC LIMIT 1`),
  pedidoDel: db.prepare(`DELETE FROM pedidos_rel WHERE de = ? AND para = ? AND tipo = ?`),
};

export default {
  nome: "cancelar",
  aliases: ["cancelarpedido", "desistir"],
  soGrupo: true,
  executar: async (ctx) => {
    const pedido = R.pedidoDoAutor.get(ctx.autorNumber);
    if (!pedido) {
      return ctx.conn.sendMessage(ctx.jid, {
        text: `🩷 @${ctx.autorNumber}, não tem nenhum pedido pra cancelar 👀`,
        mentions: [toJid(ctx.autorNumber)],
      }, { quoted: ctx.msg });
    }

    R.pedidoDel.run(pedido.de, pedido.para, pedido.tipo);

    await ctx.conn.sendMessage(ctx.jid, {
      text: `🩷 eae @${ctx.autorNumber}\ncancelou o pedido… ficou com medo? 😅`,
      mentions: [toJid(ctx.autorNumber), toJid(pedido.para)],
    }, { quoted: ctx.msg });
  },
};
