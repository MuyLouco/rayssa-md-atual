import { ensureRpgPlayer, blockIfFrozen } from "../../../rpg/utils/guard.js";
import {
  ensurePassiveState, openCompany, collectCompany, upgradeCompany,
  companyEstimatedDay, companyUpgradeCost,
  companyDef, COMPANY_TYPES, COMPANY_CONFIG,
} from "../../../rpg/services/passiveEconomyService.js";
import { contractIsActive, remainingContract } from "../../../rpg/services/rayssaManagementService.js";
import { formatRayGold } from "../../../rpg/config/raycity.config.js";

export default {
  nome: "empresa",
  aliases: ["negocio", "negócio"],
  soGrupo: true,
  executar: async (ctx) => {
    const p = await ensureRpgPlayer(ctx); if (!p) return;
    const c = ensurePassiveState(p).company;
    const acao = String(ctx.args?.[0] || "").toLowerCase();

    if (["abrir", "comprar", "criar"].includes(acao)) {
      if (await blockIfFrozen(ctx, p)) return;
      const alvo = ctx.args?.slice(1).join(" ") || "";
      if (!alvo) return ctx.reply(`🏢 Use ${ctx.prefixo}empresa abrir 1`);
      const r = await openCompany(p, alvo, { groupId: ctx.jid });
      if (!r.ok) {
        if (r.reason === "owned") return ctx.reply("🏢 Você já possui uma empresa.");
        if (r.reason === "type") return ctx.reply(`🏢 Empresa inválida. Veja ${ctx.prefixo}empresa.`);
        if (r.reason === "level") return ctx.reply(`🔒 ${r.company.name} exige nível ${r.level}.`);
        if (r.reason === "gold") return ctx.reply(`💰 Você precisa de ${formatRayGold(r.cost)}.`);
        return;
      }
      return ctx.reply(
        `╭━━━ ${r.company.emoji} 𝗘𝗠𝗣𝗥𝗘𝗦𝗔 𝗔𝗕𝗘𝗥𝗧𝗔\n` +
        `┃\n` +
        `┣› ${r.company.name}\n` +
        `┣› 🏷️ Nível 1\n` +
        `┣› 💰 Investimento: ${formatRayGold(r.cost)}\n` +
        `┣› 👩‍💼 Gestão: ${ctx.prefixo}rayssa\n` +
        `╰━━━`
      );
    }

    if (["coletar", "receber", "caixa"].includes(acao)) {
      if (await blockIfFrozen(ctx, p)) return;
      const r = await collectCompany(p, { groupId: ctx.jid });
      if (!r.ok) {
        if (r.reason === "notOwned") return ctx.reply(`🏢 Você ainda não possui empresa.`);
        return ctx.reply("💼 O caixa ainda está vazio.");
      }
      return ctx.reply(`💰 Caixa recebido: *${formatRayGold(r.amount)}*.`);
    }

    if (["melhorar", "upgrade", "upar"].includes(acao)) {
      if (await blockIfFrozen(ctx, p)) return;
      const r = await upgradeCompany(p, { groupId: ctx.jid });
      if (!r.ok) {
        if (r.reason === "notOwned") return ctx.reply(`🏢 Você ainda não possui empresa.`);
        if (r.reason === "max") return ctx.reply("🏆 Sua empresa já está no nível máximo.");
        if (r.reason === "gold") return ctx.reply(`💰 O upgrade custa ${formatRayGold(r.cost)}.`);
        return;
      }
      return ctx.reply(`⬆️ Empresa melhorada para *Nv.${r.level}* • ${formatRayGold(r.cost)}.`);
    }

    if (!c.active) {
      const lines = ["╭━━━ 🏢 𝗘𝗠𝗣𝗥𝗘𝗦𝗔𝗦", "┃"];
      COMPANY_TYPES.forEach((x, i) => {
        const locked = Number(p.progression?.level || 1) < x.level;
        lines.push(`┣› ${i + 1}. ${x.emoji} ${x.name}${locked ? ` 🔒 Nv.${x.level}` : ""}`);
        lines.push(`┃   💰 ${formatRayGold(x.price)} • ~${formatRayGold(Math.floor(x.grossPerHour * (1 - x.operatingPct / 100) * 24))}/dia`);
      });
      lines.push("┃", `┣› Abrir: ${ctx.prefixo}empresa abrir 1`, `┣› Gestão: ${ctx.prefixo}rayssa`, "╰━━━");
      return ctx.reply(lines.join("\n"));
    }

    const def = companyDef(c), next = companyUpgradeCost(c);
    const managed = contractIsActive(p, "properties");
    return ctx.reply(
      `╭━━━ ${def?.emoji || "🏢"} 𝗠𝗜𝗡𝗛𝗔 𝗘𝗠𝗣𝗥𝗘𝗦𝗔\n` +
      `┃\n` +
      `┣› ${def?.name || c.type}\n` +
      `┣› 🏷️ Nível ${c.level}/${COMPANY_CONFIG.maxLevel}\n` +
      `┣› 💼 Caixa: ${formatRayGold(c.pending)}\n` +
      `┣› 📈 Estimativa/dia: ~${formatRayGold(companyEstimatedDay(p))}\n` +
      `┣› 👩‍💼 Rayssa: ${managed ? `🟢 ${remainingContract(p, "properties")}` : "⚪ sem contrato"}\n` +
      `┃\n` +
      `┣› ${ctx.prefixo}empresa coletar\n` +
      (next ? `┣› ${ctx.prefixo}empresa melhorar • ${formatRayGold(next)}\n` : `┣› 🏆 Nível máximo\n`) +
      `┣› ${ctx.prefixo}rayssa relatorio patrimonio\n` +
      `╰━━━`
    );
  },
};
