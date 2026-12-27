
import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { formatarRespostaIA, enviarTextoAIRich } from "../../../sistemas/ia_format.js";
import { chamarCopilot } from "../../../sistemas/ia_router.js";
import {
  aprenderEstilo, resumirPerfilTexto, addMensagem, getHistorico,
} from "../../../sistemas/ia_memoria.js";

// ════════════════════════════════════════════════════════ \\
//   RAY MD — comandos/geral/ia/copilot.js                  \\
//   !copilot <texto> — assistente Copilot (GPT-5) via API    \\
//   systemzone.store (/api/copilot2), com memória persistente\\
//   própria (isolada de !claude e da IA por menção no mesmo  \\
//   chat). Usa o mesmo motor chamarCopilot() de ia_router.js,\\
//   que também alimenta a IA por menção (@bot).              \\
// ════════════════════════════════════════════════════════ \\

const PERSONA = (
  "Você é o Copilot, um assistente de IA. Responda em português do Brasil, " +
  "de forma clara, direta e educada. Não repita a mesma frase ou parágrafo " +
  "mais de uma vez na resposta. Use blocos de código (```) quando fizer " +
  "sentido para trechos de código."
);

function montarPrompt(ctx, pergunta, scope) {
  const perfilTxt = resumirPerfilTexto(ctx.autorNumber) || "";
  const historico  = getHistorico(ctx.autorNumber, scope, 6);
  const histTxt = historico.length
    ? historico.map((h) => `${h.role === "assistant" ? "Copilot" : "Usuário"}: ${h.text}`).join("\n")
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
  nome:      "copilot",
  aliases:   ["cop"],
  desc:      "Conversa com o Copilot (IA), com memória de contexto 🧠",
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
        `🧠 Uso: ${ctx.prefixo}copilot <sua pergunta>\n` +
        `Ex: ${ctx.prefixo}copilot explica o que é recursão`
      ));
    }

    await ctx.react("🧠");

    const scope  = ctx.eGrupo ? ctx.jid : "pv";
    const prompt = montarPrompt(ctx, pergunta, scope);

    try {
      const texto = await chamarCopilot(prompt);
      if (!texto) {
        await ctx.react("❌");
        return ctx.reply(__rmd_wrap("🩷 O Copilot não retornou resposta agora, tenta de novo daqui a pouco."));
      }

      const resposta = formatarRespostaIA(String(texto));

      try {
        aprenderEstilo(ctx.autorNumber, pergunta, ctx.user?.name);
        addMensagem(ctx.autorNumber, scope, "user", pergunta);
        addMensagem(ctx.autorNumber, scope, "assistant", resposta);
      } catch {}

      await enviarTextoAIRich(ctx, String(texto));
      await ctx.react("✅");
    } catch (e) {
      await ctx.react("💔");
      await ctx.reply(__rmd_wrap(`🩷 _Erro ao consultar o Copilot._ ${(e?.message || "").toString().slice(0, 120)}`));
    }
  },
};
