import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { extractNumber, toJid, getParticipantId } from "../../../ferramentas/utils.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/geral/brincadeiras/especiais.js   \\
//   casal (aleatório), shipo, chance.                      \\
// ════════════════════════════════════════════════════════ \\




// Resolve LID → @s.whatsapp.net usando o mapeamento do Baileys.
async function resolveLidToPn(conn, jid) {
  if (!jid || !jid.includes("@lid")) return jid;
  try {
    const pn = await conn?.signalRepository?.lidMapping?.getPNForLID?.(jid);
    if (pn && typeof pn === "string" && pn.includes("@")) {
      const [user, server] = pn.split("@");
      return `${user.split(":")[0]}@${server}`;
    }
  } catch { /* ignora */ }
  return jid;
}

// Retorna [{ jid, num }] com JID @s.whatsapp.net sempre que possível.
async function getMembros(ctx) {
  try {
    const meta  = await ctx.conn.groupMetadata(ctx.jid || ctx.from);
    const parts = meta?.participants || [];
    const resolved = await Promise.all(parts.map(async p => {
      let jid = getParticipantId(p);
      if (jid && jid.includes("@lid")) jid = await resolveLidToPn(ctx.conn, jid);
      const num = extractNumber(jid);
      return jid && num ? { jid, num } : null;
    }));
    return resolved.filter(Boolean);
  } catch {
    return [];
  }
}

// Embaralha array de forma aleatória (Fisher-Yates)
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// ── CASAL ALEATÓRIO ────────────────────────────────────
const casalCmd = {
  nome: "casal",
  aliases: [],
  soGrupo: true,
  executar: async (ctx) => {
    const membros = await getMembros(ctx);
    if (membros.length < 2) return ctx.reply(__rmd_wrap("💑 Precisa de pelo menos 2 membros no grupo!"));

    const [p1, p2] = shuffle(membros).slice(0, 2);

    const mentions = [p1.jid, p2.jid];
    const txt =
      `╭━━━ 💚 *DUPLA*\n` +
      `├› 👤 @${p1.num}\n` +
      `├› 💕 @${p2.num}\n` +
      `│\n` +
      `├› 💚 casal do dia!\n` +
      `╰› 🩷 Rayssa MD`;

    await ctx.conn.sendMessage(ctx.jid || ctx.from, { text: txt, mentions }, { quoted: ctx.msg });
  },
};

// ── SHIPO ────────────────────────────────────────────
const shipoCmd = {
  nome: "shipo",
  aliases: ["ship"],
  executar: async (ctx) => {
    const mentions_msg = ctx.msg?.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];

    let jid1 = mentions_msg[0] || null;
    let jid2 = mentions_msg[1] || null;

    if (jid1) jid1 = await resolveLidToPn(ctx.conn, jid1);
    if (jid2) jid2 = await resolveLidToPn(ctx.conn, jid2);

    // Só uma menção → segunda é aleatória do grupo
    if (jid1 && !jid2) {
      const membros = await getMembros(ctx);
      const num1   = extractNumber(jid1);
      const outros = membros.filter(m => m.num !== num1 && m.num !== ctx.autorNumber);
      if (!outros.length) return ctx.reply(__rmd_wrap("😍 Grupo muito vazio pra shipar!"));
      jid2 = shuffle(outros)[0].jid;
    }

    if (!jid1) return ctx.reply(__rmd_wrap("😍 Marca alguém para eu shipar!\nEx: !shipo @ ou !shipo @ @"));

    const num1 = extractNumber(jid1);
    const num2 = extractNumber(jid2);
    if (num1 === num2) return ctx.reply(__rmd_wrap("😂 Não dá pra shipar alguém com ela mesma!"));

    const pct      = Math.floor(Math.random() * 101); // 0–100 novo a cada uso
    const coracoes = pct >= 80 ? "💞💞💞" : pct >= 50 ? "💕" : pct >= 30 ? "🤔" : "😬";

    const j1 = jid1.includes("@") ? jid1 : toJid(num1);
    const j2 = jid2.includes("@") ? jid2 : toJid(num2);

    const txt =
      `😍 *SHIP DETECTOR* 😍\n` +
      `┣ @${num1} + @${num2}\n` +
      `┣ Compatibilidade: *${pct}%* ${coracoes}\n` +
      `┗ Hmm, eu shipo esses dois! 👀`;

    await ctx.conn.sendMessage(ctx.jid || ctx.from, { text: txt, mentions: [j1, j2] }, { quoted: ctx.msg });
  },
};

// ── CHANCE ───────────────────────────────────────────
const chanceCmd = {
  nome: "chance",
  aliases: [],
  executar: async (ctx) => {
    const frase = ctx.args.join(" ").trim();
    if (!frase) return ctx.reply(__rmd_wrap("🎲 Use: !chance (alguma coisa)\nEx: !chance de chover amanhã"));

    const pct = Math.floor(Math.random() * 101);

    const txt =
      `🎲 *CHANCE DETECTOR* 🎲\n` +
      `┣ A chance de "*${frase}*"\n` +
      `┣ é de *${pct}%* segundo meus estudos...\n` +
      `┗ Pode confiar! 😏`;

    return ctx.reply(__rmd_wrap(txt));
  },
};

export default [casalCmd, shipoCmd, chanceCmd];
