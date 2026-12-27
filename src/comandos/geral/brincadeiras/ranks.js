import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { extractNumber, getParticipantId } from "../../../ferramentas/utils.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/geral/brincadeiras/ranks.js       \\
//   Ranks de zoeira do grupo.                              \\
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

// Retorna [{ jid, num }] sempre com JID @s.whatsapp.net quando possível.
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

const RANKS = [
  { nome: "rankgay",     emoji: "🏳️‍🌈", label: "mais gays"      },
  { nome: "ranklesbica", emoji: "🏳️‍🌈", label: "mais lésbicas" },
  { nome: "rankhetero",  emoji: "💑",   label: "mais heteros"   },
  { nome: "rankpocoto",  emoji: "🍑",   label: "mais pocoto"    },
  { nome: "rankfeio",    emoji: "🤡",   label: "mais feios"     },
  { nome: "rankrico",    emoji: "💰",   label: "mais ricos"     },
  { nome: "rankpobre",   emoji: "💸",   label: "mais pobres"    },
  { nome: "rankputa",    emoji: "😏",   label: "mais putas"     },
  { nome: "rankcorno",   emoji: "🦌",   label: "mais cornos"    },
  { nome: "rankgado",    emoji: "🐄",   label: "mais gados"     },
  { nome: "rankvesgo",   emoji: "👀",   label: "mais vesgos"    },
  { nome: "rankcalvo",   emoji: "👨‍🦲",   label: "mais calvos"    },
  { nome: "ranknoia",    emoji: "🚬",   label: "mais noias"     },
  { nome: "ranksigma",   emoji: "😎",   label: "mais sigma"     },
  { nome: "rankbeta",    emoji: "😅",   label: "mais beta"      },
  { nome: "ranknazista", emoji: "🪖",   label: "mais nazista"   },
  { nome: "rankpau",     emoji: "🍆",   label: "mais pauzudos"  },
  { nome: "rankxrc",     emoji: "🐱",   label: "mais xerecudos" },
];

export default RANKS.map(cfg => ({
  nome: cfg.nome,
  aliases: [],
  soGrupo: true,
  executar: async (ctx) => {
    const membros = await getMembros(ctx);
    if (membros.length < 2) {
      return ctx.reply(__rmd_wrap(`${cfg.emoji} Grupo muito vazio pra fazer rank!`));
    }

    const top      = shuffle(membros).slice(0, Math.min(5, membros.length));
    const mentions = top.map(m => m.jid);

    const linhas = top.map((m, i) => `${i + 1}. @${m.num}: *${cfg.label}*`);

    const txt =
      `𑁍༺ ${cfg.emoji} *RANKING ${cfg.label.toUpperCase()}* ༻𑁍\n\n` +
      linhas.join("\n");

    await ctx.conn.sendMessage(ctx.jid || ctx.from, {
      text:     txt,
      mentions,
    }, { quoted: ctx.msg });
  },
}));
