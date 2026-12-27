
import axios from "axios";
import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { SYS_API_BASE, SYS_API_KEY } from "../../../config/tokens.js";
import { formatarRespostaIA } from "../../../sistemas/ia_format.js";
import {
  aprenderEstilo, resumirPerfilTexto, addMensagem, getHistorico,
} from "../../../sistemas/ia_memoria.js";

// ════════════════════════════════════════════════════════ \\
//   RAY MD — comandos/geral/ia/deep.js                     \\
//   !deep <texto> — DeepSearch via API systemzone.store,    \\
//   com memória persistente própria (isolada de !claude e   \\
//   !copilot no mesmo chat). Era o backend usado antes na    \\
//   IA por menção; agora vira comando dedicado.             \\
// ════════════════════════════════════════════════════════ \\

const PERSONA = (
  "Você é um assistente de IA com busca aprofundada (DeepSearch). Responda " +
  "em português do Brasil, de forma clara, direta e educada. Não repita a " +
  "mesma frase ou parágrafo mais de uma vez na resposta. Use blocos de " +
  "código (```) quando fizer sentido para trechos de código."
);

function montarPrompt(ctx, pergunta, scope) {
  const perfilTxt = resumirPerfilTexto(ctx.autorNumber) || "";
  const historico  = getHistorico(ctx.autorNumber, scope, 6);
  const histTxt = historico.length
    ? historico.map((h) => `${h.role === "assistant" ? "Assistente" : "Usuário"}: ${h.text}`).join("\n")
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
  nome:      "deep",
  aliases:   ["deepsearch"],
  desc:      "Conversa com o DeepSearch (IA), com memória de contexto 🔎",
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
        `🔎 Uso: ${ctx.prefixo}deep <sua pergunta>\n` +
        `Ex: ${ctx.prefixo}deep explica o que é recursão`
      ));
    }

    await ctx.react("🔎");

    const scope     = ctx.eGrupo ? ctx.jid : "pv";
    const sessionId = `${scope}:deep`;
    const prompt    = montarPrompt(ctx, pergunta, scope);

    try {
      // DeepSearch usa o param "q" (diferente de claude-haiku/copilot, que usam "text").
      const { data } = await axios.get(`${SYS_API_BASE}/api/ia/deepsearch`, {
        params:  { q: prompt, apikey: SYS_API_KEY },
        timeout: 60000,
      });

      if (!data?.status || !data?.result) {
        await ctx.react("❌");
        return ctx.reply(__rmd_wrap("🩷 O DeepSearch não retornou resposta agora, tenta de novo daqui a pouco."));
      }

      const resposta = formatarRespostaIA(String(data.result));

      try {
        aprenderEstilo(ctx.autorNumber, pergunta, ctx.user?.name);
        addMensagem(ctx.autorNumber, scope, "user", pergunta);
        addMensagem(ctx.autorNumber, scope, "assistant", resposta);
      } catch {}

      await ctx.reply(resposta);
      await ctx.react("✅");
    } catch (e) {
      await ctx.react("💔");
      await ctx.reply(__rmd_wrap(`🩷 _Erro ao consultar o DeepSearch._ ${(e?.message || "").toString().slice(0, 120)}`));
    }
  },
};
