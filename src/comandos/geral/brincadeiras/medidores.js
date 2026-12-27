import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/geral/brincadeiras/medidores.js   \\
//   Medidores de zoeira (% ou cm).                         \\
// ════════════════════════════════════════════════════════ \\



// Barra de progresso simples
function barra(pct) {
  const total = 10;
  const cheio = Math.round((pct / 100) * total);
  return "█".repeat(cheio) + "░".repeat(total - cheio);
}

// Resolve alvo: @ marcado > msg citada > próprio autor
function resolverAlvo(ctx) {
  if (ctx.mentionedJids && ctx.mentionedJids.length > 0) {
    const jid = ctx.mentionedJids[0];
    const num = jid.replace(/[^0-9]/g, "");
    return { numero: num, jid, isSelf: num === ctx.autorNumber };
  }
  if (ctx.quotedParticipant) {
    const num = ctx.quotedNumber || ctx.quotedParticipant.replace(/[^0-9]/g, "");
    return { numero: num, jid: ctx.quotedParticipant, isSelf: num === ctx.autorNumber };
  }
  return { numero: ctx.autorNumber, jid: ctx.autorJid, isSelf: true };
}

// Medidores de % (com barra)
const MEDIDORES_PCT = [
  { nome: "pobre",   emoji: "💸", label: "pobre"   },
  { nome: "puta",    emoji: "😏", label: "puta"    },
  { nome: "corno",   emoji: "🦌", label: "corno"   },
  { nome: "gado",    emoji: "🐄", label: "gado"    },
  { nome: "vesgo",   emoji: "👀", label: "vesgo"   },
  { nome: "calvo",   emoji: "👨‍🦲", label: "calvo"   },
  { nome: "noia",    emoji: "🚬", label: "noia"    },
  { nome: "sigma",   emoji: "😎", label: "sigma"   },
  { nome: "beta",    emoji: "😅", label: "beta"    },
  { nome: "nazista", emoji: "🪖", label: "nazista" },
  { nome: "lindo",   emoji: "😍", label: "lindo"   },
  { nome: "linda",   emoji: "😍", label: "linda"   },
  { nome: "gostoso", emoji: "🔥", label: "gostoso" },
  { nome: "gostosa", emoji: "🔥", label: "gostosa" },
  { nome: "gay",     emoji: "🏳️‍🌈", label: "gay"     },
  { nome: "lesbica", emoji: "🏳️‍🌈", label: "lésbica", aliases: ["lésbica"] },
];

// Medidores especiais (cm)
const MEDIDORES_CM = [
  { nome: "feio", emoji: "🤡", label: "feio", usaCm: false },
  { nome: "pau",   emoji: "🍆", label: "pau",   usaCm: true  },
  { nome: "bct",   emoji: "🍑", label: "bct",   usaCm: true  },
  { nome: "peito", emoji: "🍒", label: "peito", usaCm: true  },
];

function buildModuloPct(cfg) {
  return {
    nome: cfg.nome,
    aliases: cfg.aliases || [],
    executar: async (ctx) => {
      await ctx.reply(__rmd_wrap(`${cfg.emoji} Medindo, aguarde...`));
      await new Promise(r => setTimeout(r, 1200));

      const alvo = resolverAlvo(ctx);
      const pct  = Math.floor(Math.random() * 101); // 0–100
      const bar  = barra(pct);
      const txt =
        `${cfg.emoji} *Medidor de ${cfg.label}*\n` +
        `┣ @${alvo.numero}\n` +
        `┣ [${bar}] *${pct}%*\n` +
        `┗ ${alvo.isSelf ? "Você é" : "Essa pessoa é"} *${pct}%* ${cfg.label}! ${cfg.emoji}`;

      await ctx.conn.sendMessage(ctx.jid || ctx.from, {
        text:     txt,
        mentions: [alvo.jid],
      }, { quoted: ctx.msg });
    },
  };
}

function buildModuloCm(cfg) {
  return {
    nome: cfg.nome,
    aliases: [],
    executar: async (ctx) => {
      await ctx.reply(__rmd_wrap(`${cfg.emoji} Medindo, aguarde...`));
      await new Promise(r => setTimeout(r, 1200));

      const alvo = resolverAlvo(ctx);
      let resultado, linha;
      if (cfg.usaCm) {
        const cm  = Math.floor(Math.random() * 31); // 0–30 cm
        const bar = barra(Math.round((cm / 30) * 100));
        resultado = `*${cm}cm*`;
        linha = `[${bar}] ${resultado}`;
      } else {
        const pct = Math.floor(Math.random() * 101);
        const bar = barra(pct);
        resultado = `*${pct}%*`;
        linha = `[${bar}] ${resultado}`;
      }

      const txt =
        `${cfg.emoji} *Medidor de ${cfg.label}*\n` +
        `┣ @${alvo.numero}\n` +
        `┣ ${linha}\n` +
        `┗ ${alvo.isSelf ? "Seu" : "O"} ${cfg.label} mede ${resultado}! ${cfg.emoji}`;

      await ctx.conn.sendMessage(ctx.jid || ctx.from, {
        text:     txt,
        mentions: [alvo.jid],
      }, { quoted: ctx.msg });
    },
  };
}

export default [
  ...MEDIDORES_PCT.map(buildModuloPct),
  ...MEDIDORES_CM.map(buildModuloCm),
];
