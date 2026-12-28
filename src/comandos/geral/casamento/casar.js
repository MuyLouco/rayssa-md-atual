import { db } from "../../../banco/relacionamentos.js";
import { toJid } from "../../../ferramentas/utils.js";




const R = {
  buscarUser: db.prepare(`SELECT * FROM relacionamentos WHERE user1 = ? OR user2 = ?`),
  pedidoAdd: db.prepare(`INSERT OR REPLACE INTO pedidos_rel(de, para, tipo, group_jid, criado_at) VALUES(?, ?, ?, ?, ?)`),
  pedidoDoAutor: db.prepare(`SELECT * FROM pedidos_rel WHERE de = ? ORDER BY criado_at DESC LIMIT 1`),
  pedidoParaAlvo: db.prepare(`SELECT * FROM pedidos_rel WHERE para = ? ORDER BY criado_at DESC LIMIT 1`),
};

function getParceiro(rel, n) {
  return rel.user1 === n ? rel.user2 : rel.user1;
}

export default {
  nome: "casar",
  aliases: ["pedircasamento", "propor", "casamento"],
  soGrupo: true,
  executar: async (ctx) => {
    const rel = R.buscarUser.get(ctx.autorNumber, ctx.autorNumber);
    if (!rel) {
      return ctx.conn.sendMessage(ctx.jid, {
        text: `🩷 eae @${ctx.autorNumber} 👀\ntu nem tá namorando ainda kkk\nusa *!namorar @pessoa* primeiro`,
        mentions: [toJid(ctx.autorNumber)],
      }, { quoted: ctx.msg });
    }

    if (rel.status === "casado") {
      const parc = getParceiro(rel, ctx.autorNumber);
      return ctx.conn.sendMessage(ctx.jid, {
        text: `🩷 vocês já tão casados né 💍\n@${ctx.autorNumber} + @${parc}`,
        mentions: [toJid(ctx.autorNumber), toJid(parc)],
      }, { quoted: ctx.msg });
    }

    // já existe pedido pendente do autor
    const pendAutor = R.pedidoDoAutor.get(ctx.autorNumber);
    if (pendAutor) {
      return ctx.conn.sendMessage(ctx.jid, {
        text: `🩷 calma aí kkk\ntu já fez um pedido, espera a resposta 👀`,
        mentions: [toJid(ctx.autorNumber)],
      }, { quoted: ctx.msg });
    }

    const parceiro = getParceiro(rel, ctx.autorNumber);

    const pendAlvo = R.pedidoParaAlvo.get(parceiro);
    if (pendAlvo) {
      return ctx.conn.sendMessage(ctx.jid, {
        text: `🩷 ow @${ctx.autorNumber}\n@${parceiro} já tem um pedido pra responder 👀`,
        mentions: [toJid(ctx.autorNumber), toJid(parceiro)],
      }, { quoted: ctx.msg });
    }

    R.pedidoAdd.run(ctx.autorNumber, parceiro, "casamento", ctx.jid, Date.now());

    await ctx.conn.sendMessage(ctx.jid, {
      text:
        `💍 Olá, @${parceiro}!\n\n` +
        `@${ctx.autorNumber} te pediu em casamento.\n\n` +
        `Digite *sim* para aceitar ou *não* para recusar.`,
      mentions: [toJid(ctx.autorNumber), toJid(parceiro)],
    }, { quoted: ctx.msg });
  },
};
