import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { CPK_TOKEN, CPK_BASE, CPK_SERVE_ID } from "../../config/tokens.js";

// ══════════════════════════════════════════════════════════
//  RAYSSA MD — comandos/dono/restart.js
//  Reinicia o servidor via API do CloudPanel (Integrações).
//  POST /api/integrations/serve/restart?serveId=...
//  Header: Authorization: Bearer cpk_...
//  Stop + start (gap 400ms) — preserva pareamento e sessão.
// ══════════════════════════════════════════════════════════

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

export default {
  nome: "restart",
  aliases: ["reiniciar", "reboot", "reiniciarpainel", "rpainel"],
  desc: "Reinicia o servidor remotamente via CloudPanel.",
  categoria: "dono",

  async executar(ctx) {
    try { await ctx.react("♻️"); } catch {}

    await ctx.reply(__rmd_wrap(
      `⊰ *Reiniciando via Painel* ⊱\n` +
      `──────────────────\n\n` +
      `Enviando comando pro CloudPanel...\n` +
      `_O servidor volta em alguns segundos._`
    ));

    try {
      const r = await fetch(`${CPK_BASE}/api/integrations/serve/restart?serveId=${encodeURIComponent(CPK_SERVE_ID)}`, {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${CPK_TOKEN}`,
          "Content-Type":  "application/json",
        },
        body: "{}",
      }).then(x => x.json());

      if (!r?.ok) {
        await ctx.reply(__rmd_wrap(
          `❌ *Falha ao reiniciar*\n└ ${r?.error?.message || r?.error || "Erro desconhecido"}`
        ));
        return;
      }

      await sleep(1200);
      await ctx.reply(__rmd_wrap(
        `✅ *Comando aceito pelo painel*\n` +
        `└ Status: ${r.state?.status || "starting"} · PID: ${r.state?.pid || "?"}`
      ));
    } catch (e) {
      await ctx.reply(__rmd_wrap(`❌ *Erro de rede*\n└ ${e.message}`));
    }
  },
};
