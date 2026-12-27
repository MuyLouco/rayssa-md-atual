import { setAutoAfkConfig, getAutoAfkConfig, rmAutoAfkConfig, getAfk } from "../../../sistemas/afk.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — geral/extras/autoafk.js (v2.0)
//   !autoafk 1h  → ativa AFK automaticamente após 1h
//                  sem enviar nenhuma mensagem no grupo.
//   !autoafk off → cancela a configuração.
// ════════════════════════════════════════════════════════



function parseDuracao(str) {
  if (!str) return null;
  str = str.toLowerCase().trim();
  let ms = 0;
  const hMatch = str.match(/(\d+)\s*h/);
  const mMatch = str.match(/(\d+)\s*m(?:in)?/);
  const sMatch = str.match(/(\d+)\s*s/);
  if (hMatch) ms += parseInt(hMatch[1]) * 3600000;
  if (mMatch) ms += parseInt(mMatch[1]) * 60000;
  if (sMatch) ms += parseInt(sMatch[1]) * 1000;
  return ms > 0 ? ms : null;
}

function formatDuracao(ms) {
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const p = [];
  if (h > 0) p.push(`${h}h`);
  if (m > 0) p.push(`${m}min`);
  if (s > 0) p.push(`${s}s`);
  return p.join(" ") || "0s";
}

export default {
  nome: "autoafk",
  executar: async (ctx) => {
    const input = (ctx.args || []).join(" ").trim().toLowerCase();

    // ── Desativar ──
    if (input === "0") {
      rmAutoAfkConfig(ctx.autorNumber);
      return ctx.reply(
        `╭━━━━━━━━━━━━━━\n` +
        `│ ✅ Auto AFK desativado.\n` +
        `╰━━━━━━━━━━━━━━`
      );
    }

    // ── Sem argumento: mostra status atual ──
    if (!input) {
      const cfg = getAutoAfkConfig(ctx.autorNumber);
      const afk = getAfk(ctx.autorNumber);
      if (cfg) {
        return ctx.reply(
          `╭━━━━━━━━━━━━━━\n` +
          `│ ⏱️ *Auto AFK ativo*\n` +
          `├› entra em AFK após *${formatDuracao(cfg.timeout_ms)}* sem enviar mensagem\n` +
          `├› ${afk ? `💤 *AFK ativo agora*` : `✅ você está online`}\n` +
          `├›\n` +
          `├› Para cancelar: *${ctx.prefixo}autoafk off*\n` +
          `╰━━━━━━━━━━━━━━`
        );
      }
      return ctx.reply(
        `╭━━━━━━━━━━━━━━\n` +
        `│ ⏱️ *Auto AFK*\n` +
        `├› Ativa o AFK automaticamente quando\n` +
        `├› você ficar off por um tempo definido.\n` +
        `├›\n` +
        `├› *Uso:* ${ctx.prefixo}autoafk _duração_\n` +
        `├› *Ex:* ${ctx.prefixo}autoafk 1h\n` +
        `├›       ${ctx.prefixo}autoafk 30min\n` +
        `├›       ${ctx.prefixo}autoafk 2h30min\n` +
        `├›\n` +
        `├› Para cancelar: *${ctx.prefixo}autoafk off*\n` +
        `╰━━━━━━━━━━━━━━`
      );
    }

    // ── Configurar ──
    const durMs = parseDuracao(input);
    if (!durMs) {
      return ctx.reply(
        `╭━━━━━━━━━━━━━━\n` +
        `│ ❌ Duração inválida.\n` +
        `├› Use: *1h*, *30min*, *2h30min*\n` +
        `╰━━━━━━━━━━━━━━`
      );
    }

    setAutoAfkConfig(ctx.autorNumber, durMs);

    await ctx.conn.sendMessage(ctx.jid, {
      text:
        `╭━━━━━━━━━━━━━━\n` +
        `│ ⏱️ *Auto AFK configurado*\n` +
        `├› 👤 @${ctx.autorNumber}\n` +
        `├› se ficar *${formatDuracao(durMs)}* sem enviar mensagem,\n` +
        `├› o AFK será ativado automaticamente.\n` +
        `├›\n` +
        `├› Para cancelar: *${ctx.prefixo}autoafk off*\n` +
        `╰━━━━━━━━━━━━━━`,
      mentions: [ctx.autorJid],
    }, { quoted: ctx.msg });
  },
};
