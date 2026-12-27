import crypto from "node:crypto";
import { db } from "../banco/db.js";
import { logger } from "../ferramentas/logger.js";
import { banMembro } from "../ferramentas/grupo.js";
import { isDono } from "../ferramentas/permissoes.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — sistemas/figban.js                        \\
//   Permite ao admin definir UMA figurinha que, ao marcar  \\
//   a mensagem de um usuário, bane esse usuário do grupo.  \\
//                                                          \\
//   Tabela: figban (group_jid PK)                          \\
//     • ativado  INTEGER 0/1                                \\
//     • sha256   TEXT    hash do webp da figurinha          \\
//     • added_at INTEGER timestamp                          \\
// ════════════════════════════════════════════════════════ \\

db.exec(`
  CREATE TABLE IF NOT EXISTS figban (
    group_jid TEXT PRIMARY KEY,
    ativado   INTEGER NOT NULL DEFAULT 0,
    sha256    TEXT,
    added_at  INTEGER NOT NULL DEFAULT 0
  );
`);

const Q = {
  get:     db.prepare("SELECT * FROM figban WHERE group_jid=?"),
  upsert:  db.prepare(`
    INSERT INTO figban(group_jid, ativado, sha256, added_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(group_jid) DO UPDATE
      SET ativado=excluded.ativado, sha256=excluded.sha256, added_at=excluded.added_at
  `),
  setAtivado: db.prepare("UPDATE figban SET ativado=? WHERE group_jid=?"),
  insertOnlyAtivado: db.prepare("INSERT OR IGNORE INTO figban(group_jid, ativado, added_at) VALUES(?, ?, ?)"),
};

function getFigban(jid)   { return Q.get.get(jid) || null; }
function isFigbanAtivo(jid) {
  const r = getFigban(jid);
  return !!(r && r.ativado === 1 && r.sha256);
}
function setFigbanAtivado(jid, on) {
  const r = getFigban(jid);
  if (!r) Q.insertOnlyAtivado.run(jid, on ? 1 : 0, Date.now());
  else    Q.setAtivado.run(on ? 1 : 0, jid);
}
function setFigbanSticker(jid, sha256) {
  Q.upsert.run(jid, 1, sha256, Date.now());
}

function hashWebp(buffer) {
  if (!Buffer.isBuffer(buffer)) return null;
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

/**
 * Tenta processar uma mensagem como acionamento de figban:
 *   • É uma figurinha
 *   • Cita outra mensagem
 *   • Quem envia é admin/dono
 *   • Sistema figban está ativo + figurinha cadastrada bate o hash
 * Se sim, bane o autor da msg citada. Retorna true se tratou.
 */
async function tentarAcionarFigban(ctx) {
  try {
    if (!ctx?.eGrupo) return false;
    if (!isFigbanAtivo(ctx.jid)) return false;

    const m = ctx.msg?.message || {};
    const stickerNode = m.stickerMessage || m.ephemeralMessage?.message?.stickerMessage;
    if (!stickerNode) return false;

    // Só admin/dono pode banir
    if (!ctx.eAdminGrupo && !ctx.eAdminBot && !ctx.eDono) return false;

    // Precisa estar citando uma msg
    if (!ctx.temCitacao || !ctx.quotedNumber) return false;

    // Não pode banir admin/dono
    const alvoNumero = ctx.quotedNumber;
    const alvoJid    = ctx.quotedParticipant || `${alvoNumero}@s.whatsapp.net`;
    if (!alvoNumero || alvoNumero === ctx.autorNumber) return false;

    // ── Proteção de dono: figurinha de ban nunca funciona contra o dono ──
    if (isDono(alvoNumero)) {
      await ctx.reply("🛡️ Não posso banir o *dono* do bot.").catch(() => {});
      return true;
    }

    // Baixa o webp e compara hash
    const { downloadMediaMessage } = await import("@systemzero/baileys").catch(() => ({}));
    if (typeof downloadMediaMessage !== "function") {
      logger.warn("[FIGBAN] downloadMediaMessage indisponível");
      return false;
    }
    const buffer = await downloadMediaMessage(
      { message: { stickerMessage: stickerNode }, key: ctx.msg.key },
      "buffer", {}, { reuploadRequest: ctx.conn.updateMediaMessage }
    ).catch(() => null);
    if (!buffer) return false;

    const h    = hashWebp(buffer);
    const cfg  = getFigban(ctx.jid);
    if (!h || !cfg || h !== cfg.sha256) return false;

    if (!ctx.eBotAdmin) {
      await ctx.reply("⚠️ Preciso ser administradora do grupo para aplicar essa punição.").catch(() => {});
      return true;
    }

    // Banir alvo
    await banMembro(ctx.conn, ctx.jid, alvoNumero, ctx.groupMeta).catch(async () => {
      await ctx.conn.groupParticipantsUpdate(ctx.jid, [alvoJid], "remove");
    });
    await ctx.conn.sendMessage(ctx.jid, {
      text:
        `╭── 🚫 *FIGBAN* ┣━━━━━━━━━━━━━━╮\n` +
        `├› @${alvoNumero} foi removido!\n` +
        `├› 📝 Banido por figurinha de banimento\n` +
        `├›    usada por @${ctx.autorNumber}.\n` +
        `╰┣━━━━━━━━━━━━━━╯`,
      mentions: [alvoJid, ctx.autorJid].filter(Boolean),
    }).catch(() => {});
    logger.info(`[FIGBAN] ${ctx.autorNumber} baniu ${alvoNumero} em ${ctx.jid}`);
    return true;
  } catch (e) {
    logger.error(`[FIGBAN] erro: ${e?.message || e}`);
    return false;
  }
}

export {
  getFigban, isFigbanAtivo, setFigbanAtivado, setFigbanSticker,
  hashWebp, tentarAcionarFigban,
};
