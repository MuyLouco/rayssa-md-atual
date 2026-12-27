import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { extractNumber, toJid } from "../../../ferramentas/utils.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/geral/brincadeiras/interacoes.js  \\
//   Interações de zoeira que citam um @ ou reply.          \\
// ════════════════════════════════════════════════════════ \\




// Resolve o alvo (@ mencionado, reply, ou arg numérico)
function resolverAlvo(ctx) {
  // Reply
  if (ctx.msg?.message?.extendedTextMessage?.contextInfo?.participant) {
    return ctx.msg.message.extendedTextMessage.contextInfo.participant;
  }
  // Menção na mensagem
  const mentions = ctx.msg?.message?.extendedTextMessage?.contextInfo?.mentionedJid || [];
  if (mentions.length) return mentions[0];
  // Arg numérico
  if (ctx.args[0]) {
    const num = ctx.args[0].replace(/\D/g, "");
    if (num.length >= 8) return toJid(num);
  }
  return null;
}

const ACOES = [
  {
    nome: "beijo",
    aliases: [],
    emoji: "😘",
    fraseAlvo: (de, para) => `😘 *${de}* deu um beijo no(a) *${para}* com vontade! 💋`,
  },
  {
    nome: "tapa",
    aliases: [],
    emoji: "👋",
    fraseAlvo: (de, para) => `👋 *${de}* deu um tapa bem dado no(a) *${para}*! 😤`,
  },
  {
    nome: "abraço",
    aliases: ["abraco"],
    emoji: "🤗",
    fraseAlvo: (de, para) => `🤗 *${de}* deu um abraço fofo no(a) *${para}*! 💞`,
  },
  {
    nome: "mano",
    aliases: [],
    emoji: "🤝",
    fraseAlvo: (de, para) => `🤝 *${de}* deu um aperto de mão bem forte no(a) *${para}*!`,
  },
  {
    nome: "matar",
    aliases: [],
    emoji: "💀",
    fraseAlvo: (de, para) => `💀 *${de}* acabou de matar o(a) *${para}* com sucesso!`,
  },
  {
    nome: "socar",
    aliases: [],
    emoji: "🥊",
    fraseAlvo: (de, para) => `🥊 *${de}* deu um soco com tudo no(a) *${para}*! 😵`,
  },
  {
    nome: "chutar",
    aliases: [],
    emoji: "🦵",
    fraseAlvo: (de, para) => `🦵 *${de}* deu um chute bem na lata do(a) *${para}*! 😤`,
  },
  {
    nome: "amor",
    aliases: [],
    emoji: "💞",
    fraseAlvo: (de, para) => `💞 Ei *${para}*, o(a) *${de}* mandou dizer que te ama! 🥺💞`,
  },
  {
    nome: "ódio",
    aliases: ["odio"],
    emoji: "🤬",
    fraseAlvo: (de, para) => `🤬 Ei *${para}*, o(a) *${de}* mandou dizer que te odeia! 🤬😤`,
  },
  {
    nome: "gozar",
    aliases: [],
    emoji: "💦",
    fraseAlvo: (de, para) => `💦 *${de}* acabou de gozar gostoso(a) no(a) *${para}*! 😳`,
  },
  {
    nome: "boquete",
    aliases: ["bj"],
    emoji: "👄",
    fraseAlvo: (de, para) => `👄 *${de}* pagou um boquete gostoso(a) para o(a) *${para}*! 😏💦`,
  },
];

// Gera um módulo para cada ação
const modulos = ACOES.map((acao) => ({
  nome: acao.nome,
  aliases: acao.aliases,
  executar: async (ctx) => {
    const alvoJid = resolverAlvo(ctx);
    if (!alvoJid) {
      return ctx.reply(__rmd_wrap(
        `${acao.emoji} Marca alguém ou responda a mensagem de alguém para usar ${ctx.prefixo}${acao.nome}!`
      ));
    }
    const deNum   = ctx.autorNumber;
    const paraNum = extractNumber(alvoJid);
    const texto   = acao.fraseAlvo(`@${deNum}`, `@${paraNum}`);

    const deJid        = toJid(deNum);
    const paraJidFinal = alvoJid.includes("@") ? alvoJid : toJid(paraNum);

    await ctx.conn.sendMessage(ctx.jid || ctx.from, {
      text:     texto,
      mentions: [deJid, paraJidFinal],
    }, { quoted: ctx.msg });
  },
}));

export default modulos;
