// ════════════════════════════════════════════════════════
//   RPG — utils/adminTarget.js
//   Resolve o jogador-alvo de comandos administrativos
//   (menção, citação ou número), criando-o se necessário.
// ════════════════════════════════════════════════════════

import { getOrCreatePlayer } from "../services/playerService.js";
import { box } from "./textLayout.js";

async function resolveTargetPlayer(ctx) {
  const alvo = ctx.getAlvo(ctx.args);
  if (!alvo) {
    await ctx.reply(box("⚠️", "ALVO NECESSÁRIO", [`Marque, cite ou informe o número da pessoa. Ex: ${ctx.prefixo}${ctx.comandoUsado || "comando"} @pessoa <valor>`]));
    return null;
  }
  const player = await getOrCreatePlayer(ctx.jid, alvo.jid, alvo.nome);
  return { player, alvo };
}

/** Extrai o primeiro argumento numérico (após remover a menção/número do alvo). */
function extractNumberArg(args) {
  for (const a of args) {
    const clean = String(a).replace(/\D/g, "");
    if (clean && /^\d+$/.test(a.replace(/[+\-]/g, "")) && clean.length < 8) {
      return parseInt(clean, 10);
    }
  }
  // fallback: pega o último argumento puramente numérico
  const last = args[args.length - 1];
  const n = parseInt(String(last || "").replace(/\D/g, ""), 10);
  return Number.isFinite(n) ? n : null;
}

export { resolveTargetPlayer, extractNumberArg };
