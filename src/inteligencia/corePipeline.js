import { classify } from "./messageClassifier.js";
import { detectExploit, actOnExploit } from "./antiExploitEngine.js";
import { enrichUser } from "./userEnricher.js";
import { enrichGroup } from "./groupEnricher.js";
import { parseLocation } from "./locationParser.js";
import { resolve as resolvePerms } from "./permissionResolver.js";
import { pingAtividade as pingFoguinho } from "../sistemas/foguinho.js";
import { getAnti } from "../banco/db.js";
import { logUnknownMessageProbe } from "./paymentDiagnosticProbe.js";

// ════════════════════════════════════════════════════════
//   corePipeline.js
//   Pipeline da camada de inteligência:
//     1) classifica
//     2) detecta exploit (early-exit, prioridade máxima)
//     3) anexa enriquecimentos no ctx (intel.*)
//   Não substitui o pipeline de filtros do bot.js — roda
//   ANTES dele para garantir anti-payment instantâneo e
//   contexto enriquecido disponível pros filtros e a IA.
// ════════════════════════════════════════════════════════









async function runPipeline(ctx) {
  if (!ctx || !ctx.msg) return { stop: false };

  // ping leve de atividade do grupo (anti-spam do foguinho)
  if (ctx.eGrupo && ctx.jid) { try { pingFoguinho(ctx.jid); } catch {} }

  const classified = classify(ctx.msg);

  // Diagnóstico temporário do anti-payment:
  // quando a mensagem chega sem tipo reconhecido, registra SOMENTE a estrutura
  // (nomes de campos/flags), nunca payload binário, segredos ou chaves.
  try {
    const antiPaymentMode = ctx.eGrupo ? getAnti(ctx.jid, "payment") : "off";
    const unknown = !classified?.rawType || classified?.tipo === "outro";
    if (antiPaymentMode && antiPaymentMode !== "off" && unknown) {
      logUnknownMessageProbe(ctx, classified);
    }
  } catch {}

  // 1) ANTI-EXPLOIT — antes de qualquer outra coisa
  const exploit = detectExploit(classified, ctx);
  if (exploit) {
    const tratou = await actOnExploit(ctx, exploit);
    if (tratou) return { stop: true, reason: `exploit:${exploit.tipo}` };
  }

  // 2) ENRIQUECIMENTO leve (sem I/O de rede) — disponível para filtros e IA
  ctx.intel = {
    classified,
    user:        enrichUser(ctx),      // sync — sem fetchProfile
    group:       enrichGroup(ctx),
    location:    parseLocation(ctx.msg),
    permissions: resolvePerms(ctx),
  };

  return { stop: false };
}

export { runPipeline };
