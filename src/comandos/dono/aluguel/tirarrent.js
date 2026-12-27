import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { tirarHoras, getAluguel, formatarTempo } from "../../../sistemas/aluguel.js";
import { box } from "../../../sistemas/box.js";


// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — dono/aluguel/tirarrent.js               \\
//   Desconta horas/dias do aluguel de um grupo            \\
//   Uso: !tirarrent 3d | !tirarrent 12h                   \\
// ════════════════════════════════════════════════════════ \\




function parseTempo(str) {
  if (!str) return null;
  const s = str.trim().toLowerCase();
  const n = parseInt(s);
  if (isNaN(n) || n <= 0) return null;
  if (s.endsWith("d")) return n * 24;
  if (s.endsWith("h")) return n;
  return null;
}

export default {
  nome: "tirarrent",
  aliases: ["rmhoras", "descontarrent"],
  apenasDono: true,

  executar: async (ctx) => {
    if (!ctx.eDono) return ctx.reply(__rmd_wrap("👑 Este comando é exclusivo do meu dono."));

    const { args, jid } = ctx;

    if (!jid.endsWith("@g.us"))
      return ctx.reply(__rmd_wrap("🩷 Use este comando dentro do grupo."));

    if (!args[0])
      return ctx.reply(__rmd_wrap("🩷 Informe o tempo a descontar. Ex: `!tirarrent 3d` ou `!tirarrent 12h`"));

    const horas = parseTempo(args[0]);
    if (!horas) return ctx.reply(__rmd_wrap("🩷 Tempo inválido. Use ex: `3d`, `12h`."));

    const atual = getAluguel(jid);
    if (!atual || atual.horas <= 0)
      return ctx.reply(__rmd_wrap("🩷 Este grupo não possui aluguel ativo."));

    tirarHoras(jid, horas);
    const novo = getAluguel(jid);

    await ctx.reply(__rmd_wrap(box("✂️ HORAS DESCONTADAS", [
      `➖ Descontado: ${formatarTempo(horas)}`,
      `⏳ Restante: *${formatarTempo(novo.horas)}*`,
    ])));
  },
};
