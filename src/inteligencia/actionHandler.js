import { wrapReply as __rmd_wrap } from "../nucleo/ui_visual.js";


// ════════════════════════════════════════════════════════
//   actionHandler.js
//   Camada fina sobre conn.sendMessage com helpers
//   coerentes (reply seguro, menção, react, deletar).
//   Reaproveita helpers do ctx quando existem; serve como
//   API única para os módulos de inteligência.
// ════════════════════════════════════════════════════════

async function reply(ctx, text) {
  if (!text) return;
  if (typeof ctx.reply === "function") return ctx.reply(__rmd_wrap(text));
  return ctx.conn.sendMessage(ctx.from, { text: String(text) }, { quoted: ctx.msg });
}

async function replyMention(ctx, text, jids = []) {
  if (typeof ctx.replyMention === "function") return ctx.replyMention(text, jids);
  return ctx.conn.sendMessage(ctx.from, { text: String(text), mentions: jids }, { quoted: ctx.msg });
}

async function react(ctx, emoji) {
  if (typeof ctx.react === "function") return ctx.react(emoji);
  return ctx.conn.sendMessage(ctx.from, { react: { text: emoji, key: ctx.msg.key } });
}

async function deletarMsg(ctx) {
  try { await ctx.conn.sendMessage(ctx.from, { delete: ctx.msg.key }); return true; }
  catch { return false; }
}

export { reply, replyMention, react, deletarMsg };
