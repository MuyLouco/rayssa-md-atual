// ════════════════════════════════════════════════════════
//   RPG — utils/guard.js
//   Usado no início de praticamente todo comando do RPG.
//   F2.010 §19: jogador só é criado se o RPG estiver ativo no grupo.
//   F2.006: jogador preso não pode usar comandos produtivos.
// ════════════════════════════════════════════════════════

import { wrapReply } from "../../nucleo/ui_visual.js";
import { box } from "./textLayout.js";
import { isRpgEnabled } from "../services/groupService.js";
import { getOrCreatePlayer } from "../services/playerService.js";
import { processPassiveProgress, consumeManagerDecisionAlert } from "../services/passiveEconomyService.js";
import { processRayssaManagement, consumeServiceInbox } from "../services/rayssaManagementService.js";

/**
 * Garante que o RPG está ativo e retorna o jogador (criando-o se necessário).
 * Se o RPG estiver desativado, já envia a mensagem de aviso e retorna null.
 */
async function ensureRpgPlayer(ctx) {
  if (!ctx.eGrupo) {
    await ctx.reply(wrapReply("🩷 O RPG só pode ser usado dentro de um grupo."));
    return null;
  }
  const enabled = await isRpgEnabled(ctx.jid);
  if (!enabled) {
    await ctx.reply(
      box("⚔️", "RPG DESATIVADO", [
        "A RAY CITY está desativada neste grupo.",
        null,
        `Um administrador pode ativar com ${ctx.prefixo}rpg on`,
      ])
    );
    return null;
  }
  const player = await getOrCreatePlayer(ctx.jid, ctx.autorJid, ctx.autorNome || ctx.autorNumber);

  if (player.metadata.banned) {
    await ctx.reply(
      box("⛔", "ACESSO BLOQUEADO", [
        "Você foi bloqueado do sistema de RPG por um administrador.",
        player.metadata.bannedReason ? `Motivo: ${player.metadata.bannedReason}` : null,
      ])
    );
    return null;
  }

  // V11: toda entrada no RPG sincroniza apenas o que realmente pode avançar
  // offline. Na fazenda, a gerente usa canteiros + insumos do armazém; não
  // existe renda criada só pelo tempo. Conta congelada não gera renda.
  await processPassiveProgress(player, {
    groupId: ctx.jid,
    allowIncome: !player.metadata.frozen,
    save: true,
  });

  // Serviços contratados pela Rayssa são processados localmente.
  // Nenhum ciclo offline chama provedor de IA.
  await processRayssaManagement(player, {
    groupId: ctx.jid,
    allowIncome: !player.metadata.frozen,
  });

  const serviceAlert = await consumeServiceInbox(player);
  if (serviceAlert) {
    await ctx.reply(wrapReply(`👩‍💼 *Rayssa • atualização*\n\n${serviceAlert}`));
  }

  const managerAlert = await consumeManagerDecisionAlert(player);
  if (managerAlert) {
    await ctx.reply(wrapReply(`👩‍💼 *Rayssa • decisão pendente*\n\n${managerAlert}`));
  }

  return player;
}

/**
 * Bloqueia comandos econômicos (trabalhar, minerar, pescar, lenhar, roubar,
 * loja, mercado negro, oficina, banco) se a conta estiver congelada.
 */
async function blockIfFrozen(ctx, player) {
  if (!player.metadata.frozen) return false;
  await ctx.reply(
    box("🧊", "CONTA CONGELADA", [
      "Sua conta de RPG está temporariamente congelada por um administrador.",
      player.metadata.frozenReason ? `Motivo: ${player.metadata.frozenReason}` : null,
    ])
  );
  return true;
}


export { ensureRpgPlayer, blockIfFrozen };
