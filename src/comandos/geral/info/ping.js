import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";


// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/info/ping.js
//   Mede o tempo real desde que a mensagem foi enviada
//   até o bot processar — sem editar, sem 2 mensagens.
// ════════════════════════════════════════════════════════

const SEP = `┣━━━━━━━━━━━━━━`;

function classificar(ms) {
  if (ms <= 600)  return { txt: "🟢 Rápido" };
  if (ms <= 1000) return { txt: "🟡 Normal" };
  return            { txt: "🔴 Lento"  };
}

function barra(ms) {
  const total = 10;
  const cheio = Math.min(total, Math.max(1, Math.round((ms / 1500) * total)));
  const cor   = ms <= 600 ? "🟩" : ms <= 1000 ? "🟨" : "🟥";
  return cor.repeat(cheio) + "⬜".repeat(total - cheio);
}

export default {
  nome: "ping",
  aliases: ["p", "vel", "velocidade"],
  executar: async (ctx) => {
    // Pega o timestamp da mensagem original (em segundos no WhatsApp)
    const msgTimestamp = ctx.msg?.messageTimestamp
      || ctx.msg?.message?.messageTimestamp
      || ctx.timestamp;

    let ms;
    if (msgTimestamp) {
      // WhatsApp manda em segundos — converte pra ms
      const enviadoEm = Number(msgTimestamp) * 1000;
      ms = Date.now() - enviadoEm;
      // Sanidade: se der negativo ou absurdo, usa tempo de processamento
      if (ms < 0 || ms > 60_000) ms = Date.now() - (ctx._receivedAt || Date.now());
    } else {
      ms = ctx._receivedAt ? Date.now() - ctx._receivedAt : 0;
    }

    const { txt } = classificar(ms);

    await ctx.reply(__rmd_wrap([
      `╭━━━ 🏓 𝐏𝐈𝐍𝐆`,
      `├› ⚡ *${ms}ms*  ${txt}`,
      `├› ${barra(ms)}`,
      `╰› `,
      ``,
      SEP,
      `├› 🟢 até 600ms   rápido`,
      `├› 🟡 até 1000ms  normal`,
      `├› 🔴 acima disso lento`,
      SEP,
    ].join("\n")));
  },
};
