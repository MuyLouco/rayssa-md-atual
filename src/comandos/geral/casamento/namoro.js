import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { db } from "../../../banco/db.js";
import { toJid, extractNumber } from "../../../ferramentas/utils.js";


// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — Sistema de Namoro & Casamento 💚        \\
//   Tudo armazenado em SQLite, estilo Rayssa.            \\
// ════════════════════════════════════════════════════════ \\




// ─── TABELAS ┣━━━━━━━━━━━━━━
db.exec(`
  CREATE TABLE IF NOT EXISTS relacionamentos (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user1      TEXT NOT NULL,
    user2      TEXT NOT NULL,
    status     TEXT NOT NULL DEFAULT 'namorando',
    desde      INTEGER NOT NULL,
    casado_em  INTEGER,
    UNIQUE(user1, user2)
  );
  CREATE TABLE IF NOT EXISTS pedidos_rel (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    de          TEXT NOT NULL,
    para        TEXT NOT NULL,
    tipo        TEXT NOT NULL,
    group_jid   TEXT NOT NULL,
    criado_at   INTEGER NOT NULL,
    UNIQUE(de, para, tipo)
  );
  CREATE INDEX IF NOT EXISTS idx_rel_u1 ON relacionamentos(user1);
  CREATE INDEX IF NOT EXISTS idx_rel_u2 ON relacionamentos(user2);
  CREATE INDEX IF NOT EXISTS idx_ped_para ON pedidos_rel(para);
`);

const R = {
  buscarUser: db.prepare(`SELECT * FROM relacionamentos WHERE user1 = ? OR user2 = ?`),
  pedidoAdd: db.prepare(`INSERT OR REPLACE INTO pedidos_rel(de, para, tipo, group_jid, criado_at) VALUES(?, ?, ?, ?, ?)`),
  pedidoDoAutor: db.prepare(`SELECT * FROM pedidos_rel WHERE de = ? ORDER BY criado_at DESC LIMIT 1`),
  pedidoParaAlvo: db.prepare(`SELECT * FROM pedidos_rel WHERE para = ? ORDER BY criado_at DESC LIMIT 1`),
};

function getParceiro(rel, n) {
  return rel.user1 === n ? rel.user2 : rel.user1;
}

function resolverAlvo(ctx) {
  const mentioned = (ctx.mentionedJids || []).filter(j => !j.includes(extractNumber(ctx.botNumber || "")))[0];
  if (mentioned) return extractNumber(mentioned);
  if (ctx.quotedNumber) return ctx.quotedNumber;
  if (ctx.args?.[0]) {
    const n = extractNumber(ctx.args[0]);
    if (n && n.length >= 8) return n;
  }
  return null;
}

export default {
  nome: "namorar",
  aliases: ["pedir", "pedirnamoro"],
  soGrupo: true,
  executar: async (ctx) => {
    const alvo = resolverAlvo(ctx);
    if (!alvo) {
      return ctx.reply(__rmd_wrap("🩷 marca alguém aí 👀\nex: *!namorar @fulano*"));
    }

    // pedido pra si mesmo
    if (alvo === ctx.autorNumber) {
      return ctx.conn.sendMessage(ctx.jid, {
        text: `🩷 aí não né 😂\nnão dá pra namorar consigo mesmo`,
        mentions: [toJid(ctx.autorNumber)],
      }, { quoted: ctx.msg });
    }

    // autor já está em relacionamento
    const relAutor = R.buscarUser.get(ctx.autorNumber, ctx.autorNumber);
    if (relAutor) {
      const parc = getParceiro(relAutor, ctx.autorNumber);
      return ctx.conn.sendMessage(ctx.jid, {
        text: `🩷 eae @${ctx.autorNumber} 👀\ntu já tá com o(a) @${parc} e quer outra? 😅\n\nassim não dá né`,
        mentions: [toJid(ctx.autorNumber), toJid(parc)],
      }, { quoted: ctx.msg });
    }

    // alvo já está em relacionamento
    const relAlvo = R.buscarUser.get(alvo, alvo);
    if (relAlvo) {
      const parc = getParceiro(relAlvo, alvo);
      return ctx.conn.sendMessage(ctx.jid, {
        text: `🩷 calma aí kkk\n@${alvo} já tá com @${parc} 👀`,
        mentions: [toJid(alvo), toJid(parc)],
      }, { quoted: ctx.msg });
    }

    // autor já tem pedido pendente
    const pendAutor = R.pedidoDoAutor.get(ctx.autorNumber);
    if (pendAutor) {
      return ctx.conn.sendMessage(ctx.jid, {
        text: `🩷 calma aí kkk\ntu já fez um pedido, espera a resposta 👀`,
        mentions: [toJid(ctx.autorNumber)],
      }, { quoted: ctx.msg });
    }

    // alvo já tem pedido pendente
    const pendAlvo = R.pedidoParaAlvo.get(alvo);
    if (pendAlvo) {
      return ctx.conn.sendMessage(ctx.jid, {
        text: `🩷 ow @${ctx.autorNumber}\n@${alvo} já tem um pedido pra responder, espera a vez 👀`,
        mentions: [toJid(ctx.autorNumber), toJid(alvo)],
      }, { quoted: ctx.msg });
    }

    R.pedidoAdd.run(ctx.autorNumber, alvo, "namoro", ctx.jid, Date.now());

    await ctx.conn.sendMessage(ctx.jid, {
      text:
        `💗 Olá, @${alvo}!\n\n` +
        `@${ctx.autorNumber} te pediu em namoro.\n\n` +
        `Digite *sim* para aceitar ou *não* para recusar.`,
      mentions: [toJid(ctx.autorNumber), toJid(alvo)],
    }, { quoted: ctx.msg });
  },
};
