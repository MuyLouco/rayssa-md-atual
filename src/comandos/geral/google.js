
import axios from "axios";
import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/geral/google.js                    \\
//   Pesquisa notícias no Google (via RSS) e guarda os        \\
//   resultados por chat para !gopen / !gcopy / !glista.      \\
// ════════════════════════════════════════════════════════ \\

// jid → resultados da última pesquisa
const buscasPorChat = new Map();

function limparHtml(txt) {
  return String(txt || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

function extrairResultados(xml, limite = 5) {
  const itens = [];
  const blocos = xml.split(/<item>/i).slice(1);

  for (const bloco of blocos) {
    if (itens.length >= limite) break;
    const tituloMatch = bloco.match(/<title>([\s\S]*?)<\/title>/i);
    const linkMatch = bloco.match(/<link>([\s\S]*?)<\/link>/i);
    const descMatch = bloco.match(/<description>([\s\S]*?)<\/description>/i);

    const titulo = limparHtml(tituloMatch?.[1]);
    const link = limparHtml(linkMatch?.[1]);
    const desc = limparHtml(descMatch?.[1]);

    if (!titulo || !link) continue;
    itens.push({ titulo, desc, link });
  }
  return itens;
}

export default [
  {
    nome: "google",
    aliases: ["pesquisar"],
    desc: "Pesquisa algo no Google 🔎",
    categoria: "geral",

    async executar(ctx) {
      const q = (ctx.args || []).join(" ").trim();
      if (!q) return ctx.reply(__rmd_wrap(`🩷 Exemplo: *${ctx.prefixo}google Felipe Neto*`));

      await ctx.react("🔎");

      try {
        const url = `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=pt-BR&gl=BR&ceid=BR:pt-419`;
        const { data } = await axios.get(url, {
          timeout: 15000,
          headers: { "User-Agent": "Mozilla/5.0" },
        });

        const resultados = extrairResultados(data, 5);
        if (!resultados.length) {
          await ctx.react("❌");
          return ctx.reply(__rmd_wrap("🩷 Nenhum resultado encontrado."));
        }

        buscasPorChat.set(ctx.jid, resultados);

        const p = ctx.prefixo;
        const lista = resultados
          .map((r, i) => `├› *${i + 1}.* ${r.titulo}`)
          .join("\n");

        await ctx.reply(__rmd_wrap(
          `╭━━━ 🔎 *PESQUISA GOOGLE*\n` +
          `├› 🔍 _${q}_\n` +
          `│\n${lista}\n│\n` +
          `├› ${p}gopen <nº>  _(ver resultado)_\n` +
          `├› ${p}gcopy <nº>  _(copiar link)_\n` +
          `├› ${p}glista  _(ver todos)_\n` +
          `╰› 🩷 Rayssa MD`
        ));
        await ctx.react("✅");
      } catch (e) {
        await ctx.react("❌");
        await ctx.reply(__rmd_wrap(`🩷 Erro ao pesquisar: _${e.message}_`));
      }
    },
  },

  {
    nome: "gopen",
    desc: "Abre um resultado salvo de uma pesquisa no Google",
    categoria: "geral",

    async executar(ctx) {
      const num = Number((ctx.args || [])[0]);
      if (!num) return ctx.reply(__rmd_wrap(`🩷 Use: *${ctx.prefixo}gopen 1*`));

      const resultados = buscasPorChat.get(ctx.jid);
      if (!resultados?.length) {
        return ctx.reply(__rmd_wrap(`🩷 Nenhuma pesquisa salva.\nUse *${ctx.prefixo}google algo* primeiro.`));
      }

      const r = resultados[num - 1];
      if (!r) return ctx.reply(__rmd_wrap("🩷 Resultado inválido."));

      await ctx.reply(__rmd_wrap(
        `╭━━━ 🔗 *RESULTADO ${num}*\n` +
        `├› 📌 ${r.titulo}\n` +
        `├› 🌐 ${r.link}\n` +
        `╰› 🩷 Rayssa MD`
      ));
    },
  },

  {
    nome: "gcopy",
    desc: "Copia o link de um resultado salvo de uma pesquisa no Google",
    categoria: "geral",

    async executar(ctx) {
      const num = Number((ctx.args || [])[0]);
      if (!num) return ctx.reply(__rmd_wrap(`🩷 Use: *${ctx.prefixo}gcopy 1*`));

      const resultados = buscasPorChat.get(ctx.jid);
      if (!resultados?.length) {
        return ctx.reply(__rmd_wrap(`🩷 Nenhuma pesquisa salva.\nUse *${ctx.prefixo}google algo* primeiro.`));
      }

      const r = resultados[num - 1];
      if (!r) return ctx.reply(__rmd_wrap("🩷 Resultado inválido."));

      await ctx.reply(r.link);
    },
  },

  {
    nome: "glista",
    aliases: ["glist", "googlelista"],
    desc: "Lista todos os resultados salvos de uma pesquisa no Google",
    categoria: "geral",

    async executar(ctx) {
      const resultados = buscasPorChat.get(ctx.jid);
      if (!resultados?.length) {
        return ctx.reply(__rmd_wrap(`🩷 Nenhuma pesquisa salva.\nUse *${ctx.prefixo}google algo* primeiro.`));
      }

      const lista = resultados
        .map((r, i) => `├› *${i + 1}.* ${r.titulo}\n├›   🔗 ${r.link}`)
        .join("\n│\n");

      await ctx.reply(__rmd_wrap(
        `╭━━━ 📚 *TODOS OS RESULTADOS*\n│\n${lista}\n╰› 🩷 Rayssa MD`
      ));
    },
  },
];
