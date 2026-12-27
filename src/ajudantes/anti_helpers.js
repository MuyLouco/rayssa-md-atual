import { wrapReply as __rmd_wrap } from "../nucleo/ui_visual.js";
import { addWarn, getConfig, clearWarns } from "../banco/db.js";
import { banMembro } from "../ferramentas/grupo.js";
import { logger } from "../ferramentas/logger.js";
import { getAnti, setAnti } from "../banco/db.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — helpers/anti_helpers.js                    \\
//   Aplica punição (adv/ban) e padroniza o parser de modo. \\
//                                                          \\
//   Padrão NOVO de argumentos (anti-* com 3 estados):      \\
//     • 1 / on / ban → ativa em banimento (padrão)         \\
//     • adv          → ativa em advertência                \\
//     • 0 / off      → desativa                            \\
//     • sem argumento → mostra ajuda/manual do comando     \\
// ════════════════════════════════════════════════════════ \\

function getAutorMention(ctx) {
  if (ctx.autorRealJid) return ctx.autorRealJid;
  return ctx.autorJid;
}

const MODOS = ["off", "adv", "ban"];

// Recebe argumento bruto e devolve modo válido,
// "help" se vazio, ou null se argumento inválido.
function parseModo(arg) {
  if (arg === undefined || arg === null) return "help";
  const a = String(arg).trim().toLowerCase();
  if (!a) return "help";
  if (["1", "on", "ban", "banir", "kick", "ligar", "ativar"].includes(a)) return "ban";
  if (["adv", "advertencia", "advertência", "warn"].includes(a))          return "adv";
  if (["0", "off", "desativar", "desligar"].includes(a))                  return "off";
  return null;
}

function rotuloModo(m) {
  if (m === "adv") return "⚠️ Advertência";
  if (m === "ban") return "🚫 Banimento";
  return "❌ Desativado";
}

const _avisoBotNaoAdmin = new Map();

async function aplicarPunicao(ctx, modo, motivo, etiqueta = "ANTI") {
  if (!ctx.eGrupo) return;
  if (ctx.eDono || ctx.eAdminBot || ctx.eAdminGrupo) {
    logger.info(`[${etiqueta}] ignorado: ${ctx.autorNumber} é dono/admin.`);
    return;
  }
  if (!ctx.eBotAdmin) {
    const ag = Date.now();
    const last = _avisoBotNaoAdmin.get(ctx.jid) || 0;
    if (ag - last > 300_000) {
      _avisoBotNaoAdmin.set(ctx.jid, ag);
      ctx.reply(__rmd_wrap(
        `╭── ⚠️ *${etiqueta}* ┣━━━━━━━━━━━━━━╮\n` +
        `├› Detectei "${motivo}"\n` +
        `├› mas *não sou admin* do grupo.\n` +
        `├› Me promova p/ aplicar punições.\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      )).catch(() => {});
    }
    logger.warn(`[${etiqueta}] bot não é admin em ${ctx.jid} — punição abortada.`);
    return;
  }

  logger.info(`[${etiqueta}] disparado: ${ctx.autorNumber} | modo=${modo} | ${motivo}`);

  try { await ctx.conn.sendMessage(ctx.jid, { delete: ctx.msg.key }); }
  catch (e) { logger.error(`[${etiqueta}] delete: ${e.message}`); }

  if (modo === "ban") {
    try {
      const alvo = getAutorMention(ctx);
      await banMembro(ctx.conn, ctx.jid, ctx.autorNumber, ctx.groupMeta).catch(async () => {
        await ctx.conn.groupParticipantsUpdate(ctx.jid, [alvo], "remove");
      });
      clearWarns(ctx.autorNumber, ctx.jid);
      await ctx.conn.sendMessage(ctx.jid, {
        text:
          `╭── 🚫 *${etiqueta}* ┣━━━━━━━━━━━━━━╮\n` +
          `├› @${ctx.autorNumber} removido!\n` +
          `├› 📝 ${motivo}\n` +
          `╰┣━━━━━━━━━━━━━━╯`,
        mentions: [alvo],
      });
    } catch (e) { logger.error(`[${etiqueta}] ban: ${e.message}`); }
    return;
  }

  const total = addWarn(ctx.autorNumber, ctx.jid, motivo);
  const max   = parseInt(getConfig("warn_max", "3"));

  if (total >= max) {
    await banMembro(ctx.conn, ctx.jid, ctx.autorNumber, ctx.groupMeta).catch(() => {});
    clearWarns(ctx.autorNumber, ctx.jid);
    await ctx.conn.sendMessage(ctx.jid, {
      text:
        `╭── 🚫 *${etiqueta}* ┣━━━━━━━━━━━━━━╮\n` +
        `├› @${ctx.autorNumber} _(${max}/${max} adv)_\n` +
        `├› ❌ Removido por advertências.\n` +
        `├› 📝 ${motivo}\n` +
        `╰┣━━━━━━━━━━━━━━╯`,
      mentions: [getAutorMention(ctx)],
    }).catch(() => {});
    return;
  }

  await ctx.conn.sendMessage(ctx.jid, {
    text:
      `╭── ⚠️ *${etiqueta}* ┣━━━━━━━━━━━━━━╮\n` +
      `├› @${ctx.autorNumber}\n` +
      `├› 🔢 *${total}/${max} advertências*\n` +
      `├› 📝 ${motivo}\n` +
      `╰┣━━━━━━━━━━━━━━╯`,
    mentions: [getAutorMention(ctx)],
  }).catch(() => {});
}

// Helper para construir um comando anti-* (mídia)
function comandoAnti({ nome, aliases, tipo, etiqueta, emoji, manualLinhas = [] }) {
  return {
    nome, aliases, soGrupo: true,
    executar: async (ctx) => {
      if (!ctx.eAdminBot && !ctx.eAdminGrupo && !ctx.eDono)
        return ctx.reply(__rmd_wrap("🛡️ Este comando é exclusivo para administradores."));

      const arg   = ctx.args[0];
      const modo  = parseModo(arg);
      const atual = getAnti(ctx.jid, tipo);
      const p     = ctx.prefixo;

      if (modo === "help") {
        const linhas = [
          `╭── ${emoji} *${etiqueta}* ┣━━━━━━━━━━━━━━╮`,
          `├› Use: ${p}${nome} *1*    (ativa em ban)`,
          `├›      ${p}${nome} *adv*  (ativa em adv)`,
          `├›      ${p}${nome} *0*    (desativar)`,
          `├› Estado atual: ${rotuloModo(atual)}`,
        ];
        if (manualLinhas.length) {
          linhas.push("┃", "├› 📖 *Manual:*");
          for (const l of manualLinhas) linhas.push(`├› ${l}`);
        }
        linhas.push(`╰┣━━━━━━━━━━━━━━╯`);
        return ctx.reply(__rmd_wrap(linhas.join("\n")));
      }
      if (modo === null) {
        return ctx.reply(__rmd_wrap(
          `🩷 Use *${p}${nome} 1* (ban), *adv* ou *0* (off).`
        ));
      }

      setAnti(ctx.jid, tipo, modo);
      return ctx.reply(__rmd_wrap(
        `╭── ${emoji} *${etiqueta}* ┣━━━━━━━━━━━━━━╮\n` +
        `├› Estado: ${rotuloModo(modo)}\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    },
  };
}

// Mantém retrocompat para call sites antigos
function toggleModo(atual) { return (atual && atual !== "off") ? "off" : "ban"; }

export { MODOS, parseModo, toggleModo, rotuloModo, aplicarPunicao, comandoAnti };
