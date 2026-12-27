import axios from "axios";
import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";

// ════════════════════════════════════════════════════════ \\
//   RAY MD — comandos/dono/testhtml.js                     \\
//   !testhtml <código html> — sobe o HTML numa API local     \\
//   (painel-web, localhost:3000/api/testhtml) e devolve um   \\
//   link temporário (fica no ar por 1 hora). Só dono — o      \\
//   endpoint hospeda HTML arbitrário publicamente, então não \\
//   é algo pra deixar aberto pra qualquer um.                \\
// ════════════════════════════════════════════════════════ \\

export default {
  nome:      "testhtml",
  aliases:   ["thtml"],
  desc:      "Hospeda um HTML de teste por 1 hora (só dono) 🌐",
  categoria: "dono",

  async executar(ctx) {
    if (!ctx.eDono) return ctx.reply(__rmd_wrap("👑 Este comando é exclusivo do meu dono."));

    // Pega o texto bruto após o comando SEM colapsar espaços/quebras de
    // linha (ctx.args.join(" ") destruiria a formatação do HTML) — remove
    // só o primeiro token (prefixo+nome do comando, sem espaço interno).
    const html = String(ctx.texto || "").replace(/^\s*\S+/, "").trim();
    if (!html) {
      return ctx.reply(__rmd_wrap(`🩷 Uso: ${ctx.prefixo}testhtml <código html>`));
    }

    await ctx.react("⏳");

    try {
      const { data } = await axios.post(
        `http://localhost:${process.env.TESTHTML_PORT || 3010}/api/testhtml`,
        { html },
        { timeout: 15000 }
      );

      if (!data?.status) throw new Error(data?.error || "Erro");

      await ctx.reply(__rmd_wrap(`🌐 On por 1 hora:\n${data.url}`));
      await ctx.react("👍");
    } catch (e) {
      console.error("[TESTHTML]", e?.message || e);
      await ctx.react("❌");
      await ctx.reply(__rmd_wrap(`🩷 Erro: ${(e?.message || String(e)).slice(0, 200)}`));
    }
  },
};
