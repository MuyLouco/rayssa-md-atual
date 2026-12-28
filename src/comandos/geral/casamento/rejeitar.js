import { db } from "../../../banco/relacionamentos.js";
import { toJid } from "../../../ferramentas/utils.js";




const R = {
  pedidoGet: db.prepare(`SELECT * FROM pedidos_rel WHERE para = ? ORDER BY criado_at DESC LIMIT 1`),
  pedidoDel: db.prepare(`DELETE FROM pedidos_rel WHERE de = ? AND para = ? AND tipo = ?`),
};

export default {
  nome: "rejeitar",
  aliases: ["recusar", "negar", "nao", "n", "recuso"],
  semPrefixo: true,
  soGrupo: true,
  executar: async (ctx) => {
    const pedido = R.pedidoGet.get(ctx.autorNumber);
    if (!pedido) {
      // sem pedido pendente: ignora silenciosamente (sem prefixo, não responder)
      return;
    }

    R.pedidoDel.run(pedido.de, ctx.autorNumber, pedido.tipo);
    const tipo = pedido.tipo === "casamento" ? "casamento" : "namoro";

    await ctx.conn.sendMessage(ctx.jid, {
      text: `💔 @${ctx.autorNumber} recusou o pedido de ${tipo} de @${pedido.de}\n\nse cuida aí 🩷`,
      mentions: [toJid(ctx.autorNumber), toJid(pedido.de)],
    }, { quoted: ctx.msg });
  },
};
