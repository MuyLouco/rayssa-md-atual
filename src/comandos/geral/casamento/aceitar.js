import { db } from "../../../banco/relacionamentos.js";
import { toJid } from "../../../ferramentas/utils.js";




const R = {
  pedidoGet: db.prepare(`SELECT * FROM pedidos_rel WHERE para = ? AND tipo = ? ORDER BY criado_at DESC LIMIT 1`),
  pedidoDel: db.prepare(`DELETE FROM pedidos_rel WHERE de = ? AND para = ? AND tipo = ?`),
  buscarPar: db.prepare(`SELECT * FROM relacionamentos WHERE (user1 = ? AND user2 = ?) OR (user1 = ? AND user2 = ?)`),
  buscarUser: db.prepare(`SELECT * FROM relacionamentos WHERE user1 = ? OR user2 = ?`),
  inserir: db.prepare(`INSERT OR IGNORE INTO relacionamentos(user1, user2, status, desde) VALUES(?, ?, ?, ?)`),
  casar: db.prepare(`UPDATE relacionamentos SET status = 'casado', casado_em = ? WHERE id = ?`),
};

export default {
  nome: "aceitar",
  aliases: ["sim", "s", "aceito"],
  semPrefixo: true,
  soGrupo: true,
  executar: async (ctx) => {
    const meuNum = ctx.autorNumber;

    // ── CASAMENTO ──
    const pedCasamento = R.pedidoGet.get(meuNum, "casamento");
    if (pedCasamento) {
      const rel = R.buscarPar.get(meuNum, pedCasamento.de, pedCasamento.de, meuNum);
      if (rel) {
        R.casar.run(Date.now(), rel.id);
        R.pedidoDel.run(pedCasamento.de, meuNum, "casamento");
        return ctx.conn.sendMessage(ctx.jid, {
          text: `💍 e agora tá oficial!\n@${pedCasamento.de} + @${meuNum} casaram 💒\n\nfelicidades ao casal! 🩷💚`,
          mentions: [toJid(pedCasamento.de), toJid(meuNum)],
        }, { quoted: ctx.msg });
      }
      // pedido órfão, limpa
      R.pedidoDel.run(pedCasamento.de, meuNum, "casamento");
    }

    // ── NAMORO ──
    const pedNamoro = R.pedidoGet.get(meuNum, "namoro");
    if (!pedNamoro) {
      // sem pedido pendente: ignora silenciosamente (sem prefixo, não responder)
      return;
    }

    const relAutor = R.buscarUser.get(meuNum, meuNum);
    if (relAutor) {
      R.pedidoDel.run(pedNamoro.de, meuNum, "namoro");
      return ctx.conn.sendMessage(ctx.jid, {
        text: `🩷 eita @${meuNum}, tu já tá em um relacionamento 😬`,
        mentions: [toJid(meuNum)],
      }, { quoted: ctx.msg });
    }

    R.inserir.run(pedNamoro.de, meuNum, "namorando", Date.now());
    R.pedidoDel.run(pedNamoro.de, meuNum, "namoro");

    await ctx.conn.sendMessage(ctx.jid, {
      text: `💚 agora é oficial!\n@${pedNamoro.de} + @${meuNum} tão namorando\n\nfelicidades ao casal! 🩷`,
      mentions: [toJid(pedNamoro.de), toJid(meuNum)],
    }, { quoted: ctx.msg });
  },
};
