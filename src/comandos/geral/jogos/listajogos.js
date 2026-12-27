// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/jogos/listajogos.js
//   Lista os jogos interativos disponíveis na API CloudPaniel.
// ════════════════════════════════════════════════════════
import { cpGet } from "./_cloudpaniel.js";

const ARCADE_LOCAL = [
  { nome: "Jogo da Velha Rich", cmd: "velha" },
  { nome: "Memory Match", cmd: "memoria" },
  { nome: "Dino Runner", cmd: "dino" },
];

function blocoArcade(prefixo) {
  return [
    "🕹️ *RAYSSA ARCADE*",
    "",
    ...ARCADE_LOCAL.map(j => `• *${j.nome}* — ${prefixo}${j.cmd}`),
  ].join("\n");
}

export default {
  nome: "jogos",
  aliases: ["lista-jogos", "listajogos"],
  executar: async (ctx) => {
    await ctx.reply("⏳ Buscando a lista de jogos interativos...");
    let data;
    try { data = await cpGet("jogos"); }
    catch { return ctx.reply(`${blocoArcade(ctx.prefixo)}\n\n❌ Não consegui consultar os jogos externos agora.`); }
    if (!data?.ok) return ctx.reply(`❌ ${data?.error?.message || "Falha ao listar."}`);
    if (!Array.isArray(data.jogos) || !data.jogos.length) return ctx.reply("❌ Nenhum jogo encontrado.");

    let out = `${blocoArcade(ctx.prefixo)}\n\n🎮 *OUTROS JOGOS DISPONÍVEIS*\n\n`;
    for (const j of data.jogos) {
      out += `🔹 *${j.nome}* (${j.tipo})\n   ▸ comando: ${j.start}\n\n`;
    }
    if (data.dica) out += `💡 _${data.dica}_`;
    return ctx.reply(out);
  },
};
