import { ensureRpgPlayer, blockIfFrozen } from "../../../rpg/utils/guard.js";
import {
  setManagerAutoSell,
  resolveManagerDecision,
  buildReport,
} from "../../../rpg/services/passiveEconomyService.js";
import {
  SERVICE_DEFS,
  serviceKey,
  buildCenter,
  buildServiceReport,
  hireService,
  cancelService,
  setPropertyAutoSpend,
  setPropertyReserve,
  setFinanceTarget,
  setInvestmentProfile,
  setInvestmentMax,
  setInvestmentReserve,
} from "../../../rpg/services/rayssaManagementService.js";
import { formatRayGold } from "../../../rpg/config/raycity.config.js";

function onlyNumber(v) {
  const n = Number(String(v || "").replace(/[^0-9]/g, ""));
  return Number.isFinite(n) ? n : 0;
}

export default {
  nome: "gerente",
  aliases: ["gerenteia"],
  soGrupo: true,
  executar: async (ctx) => {
    const p = await ensureRpgPlayer(ctx); if (!p) return;
    const acao = String(ctx.args?.[0] || "").toLowerCase();

    if (["contratar", "renovar"].includes(acao)) {
      if (await blockIfFrozen(ctx, p)) return;
      const areaRaw = ctx.args?.[1];
      let area = serviceKey(areaRaw);
      let hourArg = ctx.args?.[2];
      // Compatibilidade simples: #gerente contratar 3h = patrimônio.
      if (!area) {
        area = "properties";
        hourArg = ctx.args?.[1];
      }
      const horas = onlyNumber(hourArg);
      const r = await hireService(p, areaRaw && serviceKey(areaRaw) ? areaRaw : area, horas, { groupId: ctx.jid });
      if (!r.ok) {
        if (r.reason === "plan") return ctx.reply(`⏱️ Escolha 1h, 3h ou 6h.`);
        if (r.reason === "active") return ctx.reply(`👩‍💼 ${r.def?.name || "Serviço"} já está ativo • ${r.remaining}.`);
        if (r.reason === "property") return ctx.reply(`🏡 Você precisa ter ao menos uma propriedade para contratar essa gestão.`);
        if (r.reason === "level") return ctx.reply(`🔒 Gestão de investimentos libera no nível ${r.level}.`);
        if (r.reason === "gold") return ctx.reply(`💰 Esse contrato custa ${formatRayGold(r.cost)}.`);
        return ctx.reply(`👩‍💼 Não consegui abrir esse contrato.`);
      }
      return ctx.reply(
        `╭━━━ 👩‍💼 𝗖𝗢𝗡𝗧𝗥𝗔𝗧𝗢 𝗔𝗧𝗜𝗩𝗢\n` +
        `┃\n` +
        `┣› ${r.def.emoji} ${r.def.name}\n` +
        `┣› ⏳ ${r.hours}h\n` +
        `┣› 💰 ${formatRayGold(r.price)}\n` +
        `┃\n` +
        `┣› Relatório: ${ctx.prefixo}rayssa relatorio ${r.def.key === "properties" ? "patrimonio" : r.def.key === "finance" ? "financeiro" : "investimentos"}\n` +
        `╰━━━`
      );
    }

    if (["cancelar", "parar", "encerrar"].includes(acao)) {
      if (await blockIfFrozen(ctx, p)) return;
      const area = serviceKey(ctx.args?.[1] || "properties");
      const r = await cancelService(p, area);
      if (!r.ok) return ctx.reply(`👩‍💼 Não há contrato ativo nessa área.`);
      return ctx.reply(`🛑 Contrato encerrado.`);
    }

    if (["venda", "vender", "limite"].includes(acao)) {
      if (await blockIfFrozen(ctx, p)) return;
      const pct = onlyNumber(ctx.args?.[1]);
      if (pct < 0 || pct > 80) return ctx.reply(`⚙️ Use um valor entre 0% e 80%.`);
      const r = await setManagerAutoSell(p, pct);
      return ctx.reply(`💵 Venda automática ajustada para *${r.pct}%* por colheita.`);
    }

    if (["orcamento", "orçamento", "gasto", "gastar"].includes(acao)) {
      if (await blockIfFrozen(ctx, p)) return;
      const value = onlyNumber(ctx.args?.[1]);
      const set = await setPropertyAutoSpend(p, value);
      return ctx.reply(`🏡 Orçamento automático do patrimônio: *${formatRayGold(set)}* por contrato.`);
    }

    if (["reserva", "reservar"].includes(acao)) {
      if (await blockIfFrozen(ctx, p)) return;
      const area = serviceKey(ctx.args?.[1]);
      const value = onlyNumber(ctx.args?.[2] || ctx.args?.[1]);
      if (area === "investments") {
        const set = await setInvestmentReserve(p, value);
        return ctx.reply(`📈 Reserva protegida dos investimentos: *${formatRayGold(set)}*.`);
      }
      const set = await setPropertyReserve(p, value);
      return ctx.reply(`🏡 Reserva mínima da carteira: *${formatRayGold(set)}*.`);
    }

    if (["meta", "carteira"].includes(acao)) {
      if (await blockIfFrozen(ctx, p)) return;
      const value = onlyNumber(ctx.args?.[1]);
      const set = await setFinanceTarget(p, value);
      return ctx.reply(`💳 Meta de carteira definida em *${formatRayGold(set)}*.`);
    }

    if (["perfil"].includes(acao)) {
      if (await blockIfFrozen(ctx, p)) return;
      const r = await setInvestmentProfile(p, ctx.args?.[1]);
      if (!r.ok) return ctx.reply(`📈 Perfis: conservador • equilibrado • agressivo`);
      return ctx.reply(`📈 Perfil de investimentos: *${r.profile}*.`);
    }

    if (["maxinvest", "maximo", "máximo"].includes(acao)) {
      if (await blockIfFrozen(ctx, p)) return;
      const set = await setInvestmentMax(p, onlyNumber(ctx.args?.[1]));
      return ctx.reply(`📈 Limite por aplicação: *${formatRayGold(set)}*.`);
    }

    if (["decidir", "decisao", "decisão", "responder"].includes(acao)) {
      if (await blockIfFrozen(ctx, p)) return;
      const r = await resolveManagerDecision(p, ctx.args?.[1], { groupId: ctx.jid });
      if (!r.ok) {
        if (r.reason === "none") return ctx.reply("✅ Nenhuma decisão pendente.");
        if (r.reason === "choice") return ctx.reply(`⚠️ Responda 1 para autorizar ou 2 para recusar.`);
        if (r.reason === "gold") return ctx.reply(`💰 Saldo insuficiente para essa autorização.`);
        return ctx.reply(`⚠️ Não consegui concluir essa decisão agora.`);
      }
      if (r.action === "declined") return ctx.reply("👌 Decisão registrada. Nada foi alterado.");
      if (r.action === "sold") return ctx.reply(`💰 Venda autorizada: ${r.sale.qty} ${r.sale.crop.name} • ${formatRayGold(r.sale.revenue)}.`);
      if (r.action === "restocked") return ctx.reply(`🌱 Reposição feita: ${r.restock.qty} ${r.restock.crop.name} • ${formatRayGold(r.restock.cost)}.`);
      if (r.action === "farm_upgraded") return ctx.reply(`⬆️ Fazenda melhorada para Nv.${r.upgrade.level} • ${formatRayGold(r.upgrade.cost)}.`);
      if (r.action === "company_upgraded") return ctx.reply(`🏢 Empresa melhorada para Nv.${r.upgrade.level} • ${formatRayGold(r.upgrade.cost)}.`);
      return ctx.reply("✅ Feito.");
    }

    if (["relatorio", "relatório"].includes(acao)) {
      const area = serviceKey(ctx.args?.[1]) || ctx.args?.[1] || "properties";
      if (String(area).startsWith("faz")) return ctx.reply(buildReport(p, "fazenda"));
      return ctx.reply(buildServiceReport(p, area));
    }

    return ctx.reply(buildCenter(p, ctx.prefixo));
  },
};
