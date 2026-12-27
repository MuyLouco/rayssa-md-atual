import { ensureRpgPlayer, blockIfFrozen } from "../../../rpg/utils/guard.js";
import {
  serviceKey, buildCenter, buildServiceReport, hireService, cancelService,
  setPropertyAutoSpend, setPropertyReserve, setFinanceTarget,
  setInvestmentProfile, setInvestmentMax, setInvestmentReserve,
} from "../../../rpg/services/rayssaManagementService.js";
import { setManagerAutoSell, resolveManagerDecision, buildReport } from "../../../rpg/services/passiveEconomyService.js";
import { formatRayGold } from "../../../rpg/config/raycity.config.js";

const numberOf = (v) => {
  const n = Number(String(v || "").replace(/[^0-9]/g, ""));
  return Number.isFinite(n) ? n : 0;
};

export default {
  nome: "rayssa",
  aliases: ["ray", "gestao", "gestão", "contratosrayssa"],
  soGrupo: true,
  executar: async (ctx) => {
    const p = await ensureRpgPlayer(ctx); if (!p) return;
    const acao = String(ctx.args?.[0] || "").toLowerCase();

    if (["contratar", "renovar"].includes(acao)) {
      if (await blockIfFrozen(ctx, p)) return;
      const areaRaw = ctx.args?.[1];
      const area = serviceKey(areaRaw);
      const horas = numberOf(ctx.args?.[2]);
      const r = await hireService(p, areaRaw || area, horas, { groupId: ctx.jid });
      if (!r.ok) {
        if (r.reason === "plan") return ctx.reply(`👩‍💼 Use: ${ctx.prefixo}rayssa contratar patrimonio 3h\nÁreas: patrimônio • financeiro • investimentos`);
        if (r.reason === "active") return ctx.reply(`🟢 ${r.def?.name || "Contrato"} já está ativo • ${r.remaining}.`);
        if (r.reason === "property") return ctx.reply(`🏡 Você ainda não possui fazenda ou empresa.`);
        if (r.reason === "level") return ctx.reply(`🔒 Investimentos gerenciados liberam no nível ${r.level}.`);
        if (r.reason === "gold") return ctx.reply(`💰 Esse contrato custa ${formatRayGold(r.cost)}.`);
        return ctx.reply("👩‍💼 Não consegui abrir esse contrato.");
      }
      return ctx.reply(
        `╭━━━ 👩‍💼 𝗥𝗔𝗬𝗦𝗦𝗔 𝗖𝗢𝗡𝗧𝗥𝗔𝗧𝗔𝗗𝗔\n` +
        `┃\n` +
        `┣› ${r.def.emoji} ${r.def.name}\n` +
        `┣› ⏳ ${r.hours}h\n` +
        `┣› 💰 ${formatRayGold(r.price)}\n` +
        `╰━━━`
      );
    }

    if (["cancelar", "parar", "encerrar"].includes(acao)) {
      if (await blockIfFrozen(ctx, p)) return;
      const r = await cancelService(p, ctx.args?.[1]);
      if (!r.ok) return ctx.reply("⚪ Não há contrato ativo nessa área.");
      return ctx.reply("🛑 Contrato encerrado.");
    }

    if (["relatorio", "relatório"].includes(acao)) {
      const raw = String(ctx.args?.[1] || "");
      if (/^faz/i.test(raw)) return ctx.reply(buildReport(p, "fazenda"));
      return ctx.reply(buildServiceReport(p, raw || "properties"));
    }

    if (["venda", "vender"].includes(acao)) {
      if (await blockIfFrozen(ctx, p)) return;
      const r = await setManagerAutoSell(p, numberOf(ctx.args?.[1]));
      return ctx.reply(`💵 Venda automática: *${r.pct}%*.`);
    }

    if (["orcamento", "orçamento", "gasto"].includes(acao)) {
      if (await blockIfFrozen(ctx, p)) return;
      const v = await setPropertyAutoSpend(p, numberOf(ctx.args?.[1]));
      return ctx.reply(`🏡 Orçamento automático: *${formatRayGold(v)}* por contrato.`);
    }

    if (["reserva"].includes(acao)) {
      if (await blockIfFrozen(ctx, p)) return;
      const area = serviceKey(ctx.args?.[1]);
      const value = numberOf(ctx.args?.[2] || ctx.args?.[1]);
      if (area === "investments") return ctx.reply(`📈 Reserva protegida: *${formatRayGold(await setInvestmentReserve(p, value))}*.`);
      return ctx.reply(`🏡 Reserva da carteira: *${formatRayGold(await setPropertyReserve(p, value))}*.`);
    }

    if (["meta"].includes(acao)) {
      if (await blockIfFrozen(ctx, p)) return;
      return ctx.reply(`💳 Meta de carteira: *${formatRayGold(await setFinanceTarget(p, numberOf(ctx.args?.[1])))}*.`);
    }

    if (["perfil"].includes(acao)) {
      if (await blockIfFrozen(ctx, p)) return;
      const r = await setInvestmentProfile(p, ctx.args?.[1]);
      return ctx.reply(r.ok ? `📈 Perfil: *${r.profile}*.` : "📈 Perfis: conservador • equilibrado • agressivo");
    }

    if (["maxinvest", "maximo", "máximo"].includes(acao)) {
      if (await blockIfFrozen(ctx, p)) return;
      return ctx.reply(`📈 Máximo por aplicação: *${formatRayGold(await setInvestmentMax(p, numberOf(ctx.args?.[1])))}*.`);
    }

    if (["decidir", "decisao", "decisão"].includes(acao)) {
      if (await blockIfFrozen(ctx, p)) return;
      const r = await resolveManagerDecision(p, ctx.args?.[1], { groupId: ctx.jid });
      if (!r.ok) return ctx.reply(r.reason === "none" ? "✅ Nenhuma decisão pendente." : "⚠️ Use 1 para autorizar ou 2 para recusar.");
      if (r.action === "declined") return ctx.reply("👌 Tudo bem. Mantive como estava.");
      if (r.action === "sold") return ctx.reply(`💰 Venda concluída • ${formatRayGold(r.sale.revenue)}.`);
      if (r.action === "restocked") return ctx.reply(`🌱 Reposição concluída • ${formatRayGold(r.restock.cost)}.`);
      if (r.action === "farm_upgraded") return ctx.reply(`⬆️ Fazenda agora é Nv.${r.upgrade.level}.`);
      if (r.action === "company_upgraded") return ctx.reply(`🏢 Empresa agora é Nv.${r.upgrade.level}.`);
      return ctx.reply("✅ Feito.");
    }

    return ctx.reply(buildCenter(p, ctx.prefixo));
  },
};
