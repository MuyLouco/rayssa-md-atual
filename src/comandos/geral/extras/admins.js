import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { extractNumber } from "../../../ferramentas/utils.js";
import { card } from "../../../ajudantes/visual.js";


// ════════════════════════════════════════════════════════
//   RAYSSA MD — geral/extras/admins.js (v5.2)
//   Correção: marca admins reais em grupos LID incluindo todos os JIDs possíveis.
// ════════════════════════════════════════════════════════

const _cooldown = new Map();
const COOLDOWN_MS = 5 * 60 * 1000;
setInterval(() => {
  const t = Date.now();
  for (const [k, v] of _cooldown) if (t - v > COOLDOWN_MS) _cooldown.delete(k);
}, 60_000).unref?.();

function jidValido(valor) {
  const raw = String(valor || "").trim();
  if (!raw) return "";
  if (raw.endsWith("@s.whatsapp.net") || raw.endsWith("@lid")) return raw;
  const num = extractNumber(raw);
  if (!num) return "";
  if (raw.includes("lid")) return `${num}@lid`;
  if (num.length >= 8 && num.length <= 15) return `${num}@s.whatsapp.net`;
  return "";
}

function addUnico(arr, valor) {
  const jid = jidValido(valor);
  if (jid && !arr.includes(jid)) arr.push(jid);
}

// Resolve um participante em { mentions, tag, num } onde:
//   mentions → inclui @lid e @s.whatsapp.net, pois cada versão do WhatsApp/Baileys
//              marca usando um deles em grupos LID.
//   tag      → texto @... que casa com o primeiro JID real do grupo.
//   num      → número real quando existe, usado só para dedup/fallback.
function resolverAdmin(p) {
  if (!p) return null;
  const mentions = [];

  // Em grupos LID, o JID que marca de verdade costuma ser p.id/p.lid (@lid).
  addUnico(mentions, p.id || p.jid);
  addUnico(mentions, p.lid);

  // phoneNumber/pn geralmente traz o número real, útil para exibição e fallback.
  const phoneRaw =
    (typeof p.phoneNumber === "string" && p.phoneNumber) ||
    (typeof p.pn === "string" && p.pn) ||
    (typeof p.jid === "string" && p.jid.endsWith("@s.whatsapp.net") && p.jid) ||
    (typeof p.phone === "string" && p.phone) ||
    "";
  addUnico(mentions, phoneRaw);

  const numReal = extractNumber(phoneRaw || (String(p.id || "").includes("@s.whatsapp.net") ? p.id : ""));
  const numFallback = extractNumber(p.id || p.lid || p.jid || phoneRaw);
  const num = numReal || numFallback;
  const tag = extractNumber(mentions[0]) || num;

  if (!mentions.length || !tag) return null;
  return { mentions, tag, num };
}

export default {
  nome: "admins",
  aliases: ["chamaradm", "chamaradmins"],
  executar: async (ctx) => {
    if (!ctx.eGrupo) return ctx.reply(__rmd_wrap("🩷 use em um grupo."));
    const last = _cooldown.get(ctx.jid) || 0;
    if (Date.now() - last < COOLDOWN_MS) {
      const restam = Math.ceil((COOLDOWN_MS - (Date.now() - last)) / 60000);
      return ctx.reply(__rmd_wrap(`🩷 espere ${restam} min para chamar admins de novo.`));
    }

    // Busca metadata fresca (mais confiável que ctx.groupMeta em cache)
    let participants = ctx.groupMeta?.participants || [];
    try {
      const meta = await ctx.conn.groupMetadata(ctx.jid);
      if (meta?.participants?.length) participants = meta.participants;
    } catch {}

    const admins = participants
      .filter(p => p.admin === "admin" || p.admin === "superadmin")
      .map(resolverAdmin)
      .filter(Boolean);

    // Dedup por participante/linha exibida, mas mantendo todos os JIDs possíveis para mentions.
    const seen = new Set();
    const dedup = [];
    for (const a of admins) {
      const key = a.mentions[0] || a.num || a.tag;
      if (seen.has(key)) continue;
      seen.add(key);
      dedup.push(a);
    }

    if (!dedup.length) return ctx.reply(__rmd_wrap("🩷 não achei admins neste grupo."));
    _cooldown.set(ctx.jid, Date.now());

    const mentions = [...new Set(dedup.flatMap(a => a.mentions))];
    const autorNum = String(ctx.autorNumber || (ctx.autorJid || "").split("@")[0] || "").replace(/\D/g, "");
    const todosMention = [...new Set([ctx.autorJid, ...mentions].filter(Boolean))];

    await ctx.conn.sendMessage(ctx.jid, {
      text: card({
        titulo: "CHAMANDO ADMINS",
        emoji:  "🚨",
        linhas: [
          `👤 @${autorNum} solicita`,
          `   a presença da administração.`,
          ``,
          `⚠️ atenção admins do grupo`,
          ...dedup.map(a => `• @${a.tag}`),
        ],
      }),
      mentions: todosMention,
      contextInfo: { mentionedJid: todosMention },
    }, { quoted: ctx.msg });
  },
};
