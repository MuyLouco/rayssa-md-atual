import { db } from "../../../banco/relacionamentos.js";
import { toJid } from "../../../ferramentas/utils.js";




const R = {
  buscarUser: db.prepare(`SELECT * FROM relacionamentos WHERE user1 = ? OR user2 = ?`),
  deletar: db.prepare(`DELETE FROM relacionamentos WHERE id = ?`),
  limparPedidos: db.prepare(`DELETE FROM pedidos_rel WHERE de = ? OR para = ?`),
};

function getParceiro(rel, n) {
  return rel.user1 === n ? rel.user2 : rel.user1;
}

export default {
  nome: "terminar",
  aliases: ["divorcio", "divórcio", "divorciar", "separar", "acabar"],
  soGrupo: true,
  executar: async (ctx) => {
    const rel = R.buscarUser.get(ctx.autorNumber, ctx.autorNumber);
    if (!rel) {
      return ctx.conn.sendMessage(ctx.jid, {
        text: `🩷 @${ctx.autorNumber}, tu nem tá com ninguém 👀`,
        mentions: [toJid(ctx.autorNumber)],
      }, { quoted: ctx.msg });
    }

    const parceiro = getParceiro(rel, ctx.autorNumber);
    const tipo = rel.status === "casado" ? "se divorciaram" : "terminaram";

    R.deletar.run(rel.id);
    R.limparPedidos.run(ctx.autorNumber, ctx.autorNumber);

    await ctx.conn.sendMessage(ctx.jid, {
      text: `💔 @${ctx.autorNumber} e @${parceiro} ${tipo}…\nbora superar 🩷`,
      mentions: [toJid(ctx.autorNumber), toJid(parceiro)],
    }, { quoted: ctx.msg });
  },
};
