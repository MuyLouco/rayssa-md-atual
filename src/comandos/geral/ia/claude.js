
import axios from "axios";
import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { SYS_API_BASE, SYS_API_KEY } from "../../../config/tokens.js";
import { formatarRespostaIA } from "../../../sistemas/ia_format.js";
import {
  aprenderEstilo, resumirPerfilTexto, addMensagem, getHistorico,
} from "../../../sistemas/ia_memoria.js";

// ════════════════════════════════════════════════════════ \\
//   RAY MD — comandos/geral/ia/claude.js                   \\
//   !claude <texto> — acesso direto ao Claude (Haiku) via   \\
//   API systemzone.store, com memória persistente própria   \\
//   (isolada de !copilot e da IA por menção no mesmo chat). \\
// ════════════════════════════════════════════════════════ \\

const PERSONA = (
  "Você é o Claude, um assistente de IA. Responda em português do Brasil, " +
  "de forma clara, direta e educada. Não repita a mesma frase ou parágrafo " +
  "mais de uma vez na resposta. Use blocos de código (```) quando fizer " +
  "sentido para trechos de código."
);

function montarPrompt(ctx, pergunta, scope) {
  const perfilTxt = resumirPerfilTexto(ctx.autorNumber) || "";
  const historico  = getHistorico(ctx.autorNumber, scope, 6);
  const histTxt = historico.length
    ? historico.map((h) => `${h.role === "assistant" ? "Claude" : "Usuário"}: ${h.text}`).join("\n")
    : "";

  return [
    `[INSTRUÇÕES]\n${PERSONA}`,
    perfilTxt,
    histTxt ? `[HISTÓRICO RECENTE]\n${histTxt}\n[/HISTÓRICO]` : "",
    `[PERGUNTA ATUAL]\n${pergunta}`,
  ].filter(Boolean).join("\n\n");
}

import { iaLiberada, motivoBloqueio } from "../../../ajudantes/rayssa_ia.js";

export default {
  nome:      "claude",
  aliases:   ["cl"],
  desc:      "Conversa com o Claude (IA), com memória de contexto 🤖",
  categoria: "geral",

  async executar(ctx) {
    if (!iaLiberada(ctx)) {
      const m = motivoBloqueio(ctx);
      const msg = m === 'restrita_ao_dono'
        ? '🧠 A IA da Rayssa está *restrita ao dono* no momento.'
        : m === 'desativada_grupo'
          ? '🧠 A IA da Rayssa está *desativada nesse grupo*.'
          : '🧠 A IA da Rayssa está *desativada* no momento.';
      try { await ctx.react('🚫'); } catch {}
      return ctx.reply(msg);
    }
    const pergunta = (ctx.args || []).join(" ").trim();
    if (!pergunta) {
      return ctx.reply(__rmd_wrap(
        `🤖 Uso: ${ctx.prefixo}claude <sua pergunta>\n` +
        `Ex: ${ctx.prefixo}claude explica o que é recursão`
      ));
    }

    await ctx.react("🤖");

    const scope     = ctx.eGrupo ? ctx.jid : "pv";
    const sessionId = `${scope}:claude`;
    const prompt    = montarPrompt(ctx, pergunta, scope);

    try {
      const { data } = await axios.get(`${SYS_API_BASE}/api/ia/claude-haiku`, {
        params:  { apikey: SYS_API_KEY, text: prompt, id: sessionId },
        timeout: 60000,
      });

      if (!data?.text) {
        await ctx.react("❌");
        return ctx.reply(__rmd_wrap("🩷 O Claude não retornou resposta agora, tenta de novo daqui a pouco."));
      }

      const resposta = formatarRespostaIA(String(data.text));

      try {
        aprenderEstilo(ctx.autorNumber, pergunta, ctx.user?.name);
        addMensagem(ctx.autorNumber, scope, "user", pergunta);
        addMensagem(ctx.autorNumber, scope, "assistant", resposta);
      } catch {}

      await ctx.reply(resposta);
      await ctx.react("✅");
    } catch (e) {
      await ctx.react("💔");
      await ctx.reply(__rmd_wrap(`🩷 _Erro ao consultar o Claude._ ${(e?.message || "").toString().slice(0, 120)}`));
    }
  },
};
