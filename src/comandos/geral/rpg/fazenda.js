import { ensureRpgPlayer, blockIfFrozen } from "../../../rpg/utils/guard.js";
import {
  ensurePassiveState, buyFarm, collectFarm, upgradeFarm,
  stockFarmSeeds, manualPlantFarm, harvestFarm, sellFarmProduce, setFarmFocus,
  compactFarmStock, farmMarketSnapshot, farmNextHarvest,
  managerIsActive, remainingManager, farmUpgradeCost,
  farmWarehouseCapacity, farmPlotCapacity, buildReport,
  FARM_CONFIG, FARM_CROPS,
} from "../../../rpg/services/passiveEconomyService.js";
import { contractIsActive, remainingContract } from "../../../rpg/services/rayssaManagementService.js";
import { formatRayGold } from "../../../rpg/config/raycity.config.js";

function tempo(ms) {
  const min = Math.max(0, Math.ceil(Number(ms || 0) / 60000));
  if (min < 60) return `${min}min`;
  return `${Math.floor(min / 60)}h ${min % 60}min`;
}

function estoqueLinha(items, vazio = "vazio") {
  if (!items?.length) return vazio;
  return items.map((x) => `${x.crop.emoji} ${x.crop.name} ${x.qty}`).join(" • ");
}

export default {
  nome: "fazenda",
  aliases: ["farm"],
  soGrupo: true,
  executar: async (ctx) => {
    const p = await ensureRpgPlayer(ctx); if (!p) return;
    const s = ensurePassiveState(p), f = s.farm, m = s.manager;
    const acao = String(ctx.args?.[0] || "").toLowerCase();

    if (["comprar", "abrir", "criar"].includes(acao)) {
      if (await blockIfFrozen(ctx, p)) return;
      const r = await buyFarm(p, { groupId: ctx.jid });
      if (!r.ok) {
        if (r.reason === "owned") return ctx.reply("🌾 Você já possui uma fazenda.");
        if (r.reason === "level") return ctx.reply(`🔒 A fazenda libera no nível ${r.level}.`);
        if (r.reason === "gold") return ctx.reply(`💰 A fazenda custa ${formatRayGold(r.cost)} na carteira.`);
        return;
      }
      return ctx.reply(
        `╭━━━ 🌾 𝗡𝗢𝗩𝗔 𝗙𝗔𝗭𝗘𝗡𝗗𝗔\n` +
        `┃\n` +
        `┣› 🏷️ Nível 1\n` +
        `┣› 🌱 Canteiros: ${farmPlotCapacity(ensurePassiveState(p).farm)}\n` +
        `┣› 📦 Armazém: ${farmWarehouseCapacity(ensurePassiveState(p).farm)} espaços\n` +
        `┃\n` +
        `┣› Próximo passo: ${ctx.prefixo}fazenda sementes\n` +
        `┣› Gestão: ${ctx.prefixo}rayssa\n` +
        `╰━━━`
      );
    }

    if (["sementes", "mercado", "precos", "preços"].includes(acao)) {
      if (!f.active) return ctx.reply(`🌾 Use ${ctx.prefixo}fazenda comprar para começar.`);
      const rows = farmMarketSnapshot(p).map((x, i) => {
        const lock = x.unlocked ? "" : ` 🔒 Nv.${x.unlockLevel}`;
        return `┣› ${i + 1}. ${x.emoji} ${x.name}${lock}\n┃   🌱 ${formatRayGold(x.seedPrice)} • 💰 ${formatRayGold(x.priceNow)}/un. • ⏳ ${x.cycleMinutes}min`;
      });
      return ctx.reply([
        "╭━━━ 🌱 𝗠𝗘𝗥𝗖𝗔𝗗𝗢 𝗥𝗨𝗥𝗔𝗟",
        "┃",
        ...rows,
        "┃",
        `┣› Comprar: ${ctx.prefixo}fazenda abastecer milho 30`,
        `┣› Foco: ${ctx.prefixo}fazenda foco milho`,
        "╰━━━",
      ].join("\n"));
    }

    if (["abastecer", "estoque", "comprarsemente", "comprarsementes"].includes(acao)) {
      if (await blockIfFrozen(ctx, p)) return;
      const crop = ctx.args?.[1];
      const qtd = Number(ctx.args?.[2]);
      if (!crop || !Number.isFinite(qtd)) {
        return ctx.reply(`📦 Use: ${ctx.prefixo}fazenda abastecer milho 30\n🌱 Opções: ${ctx.prefixo}fazenda sementes`);
      }
      const r = await stockFarmSeeds(p, crop, qtd, { groupId: ctx.jid });
      if (!r.ok) {
        if (r.reason === "notOwned") return ctx.reply(`🌾 Você ainda não possui uma fazenda.`);
        if (r.reason === "crop") return ctx.reply(`🌱 Semente inválida. Veja ${ctx.prefixo}fazenda sementes.`);
        if (r.reason === "level") return ctx.reply(`🔒 ${r.crop.name} libera na Fazenda Nv.${r.level}.`);
        if (r.reason === "space") return ctx.reply(`📦 Armazém cheio. Espaço livre: ${r.free}.`);
        if (r.reason === "gold") return ctx.reply(`💰 Essa compra custa ${formatRayGold(r.cost)}.`);
        return;
      }
      return ctx.reply(
        `╭━━━ 📦 𝗔𝗥𝗠𝗔𝗭𝗘́𝗠\n` +
        `┃\n` +
        `┣› ${r.crop.emoji} +${r.qty} sementes de ${r.crop.name}\n` +
        `┣› 💰 ${formatRayGold(r.cost)}\n` +
        `┣› 📦 Estoque: ${r.stock}\n` +
        `╰━━━`
      );
    }

    if (["foco", "priorizar", "prioridade"].includes(acao)) {
      if (await blockIfFrozen(ctx, p)) return;
      const r = await setFarmFocus(p, ctx.args?.[1]);
      if (!r.ok) {
        if (r.reason === "crop") return ctx.reply(`🌱 Escolha uma cultura em ${ctx.prefixo}fazenda sementes.`);
        if (r.reason === "level") return ctx.reply(`🔒 ${r.crop.name} libera na Fazenda Nv.${r.level}.`);
        return ctx.reply(`🌾 Você ainda não possui uma fazenda.`);
      }
      return ctx.reply(`🎯 Produção principal alterada para ${r.crop.emoji} *${r.crop.name}*.`);
    }

    if (["plantar", "planta"].includes(acao)) {
      if (await blockIfFrozen(ctx, p)) return;
      const crop = ctx.args?.[1];
      const qtd = Number(ctx.args?.[2] || 1);
      if (!crop) return ctx.reply(`🌱 Use: ${ctx.prefixo}fazenda plantar milho 2`);
      const r = await manualPlantFarm(p, crop, qtd);
      if (!r.ok) {
        if (r.reason === "notOwned") return ctx.reply(`🌾 Você ainda não possui uma fazenda.`);
        if (r.reason === "crop") return ctx.reply(`🌱 Cultura inválida. Veja ${ctx.prefixo}fazenda sementes.`);
        if (r.reason === "level") return ctx.reply(`🔒 ${r.crop.name} libera na Fazenda Nv.${r.level}.`);
        if (r.reason === "plots") return ctx.reply("🌱 Todos os canteiros estão ocupados.");
        if (r.reason === "seeds") return ctx.reply(`📦 Faltam sementes de ${r.crop.name}.`);
        return;
      }
      return ctx.reply(`🌱 ${r.planted} canteiro(s) de ${r.crop.name} plantado(s).\n⏳ Colheita em ~${r.crop.cycleMinutes}min.`);
    }

    if (["colher", "colheita"].includes(acao)) {
      if (await blockIfFrozen(ctx, p)) return;
      const r = await harvestFarm(p);
      if (!r.ok) {
        if (r.reason === "notOwned") return ctx.reply(`🌾 Você ainda não possui uma fazenda.`);
        if (r.reason === "notReady") return ctx.reply("⏳ Ainda não há colheita pronta.");
        if (r.reason === "space") return ctx.reply("📦 A produção está pronta, mas o armazém está cheio.");
        return;
      }
      const itens = Object.entries(r.harvested).map(([key, qtd]) => {
        const c = FARM_CROPS.find((x) => x.key === key);
        return `┣› ${c?.emoji || "🌱"} ${c?.name || key}: +${qtd}`;
      });
      return ctx.reply([
        "╭━━━ 🌾 𝗖𝗢𝗟𝗛𝗘𝗜𝗧𝗔",
        "┃",
        ...itens,
        ...(r.blocked ? [`┣› ⚠️ ${r.blocked} canteiro(s) aguardando espaço`] : []),
        "╰━━━",
      ].join("\n"));
    }

    if (["vender", "venda"].includes(acao)) {
      if (await blockIfFrozen(ctx, p)) return;
      const crop = ctx.args?.[1];
      const qtd = ctx.args?.[2] || "tudo";
      if (!crop) return ctx.reply(`💰 Use: ${ctx.prefixo}fazenda vender milho 20\nou ${ctx.prefixo}fazenda vender milho tudo`);
      const r = await sellFarmProduce(p, crop, qtd, { groupId: ctx.jid });
      if (!r.ok) {
        if (r.reason === "crop") return ctx.reply(`🌱 Cultura inválida.`);
        if (r.reason === "empty") return ctx.reply(`📦 Você não tem ${r.crop.name} colhido.`);
        return ctx.reply("💰 A venda não foi concluída.");
      }
      return ctx.reply(`💰 ${r.crop.emoji} ${r.qty} ${r.crop.name} vendidos por *${formatRayGold(r.revenue)}*.\n📈 ${formatRayGold(r.unitPrice)}/un.`);
    }

    if (["receber", "coletar", "legado"].includes(acao)) {
      if (await blockIfFrozen(ctx, p)) return;
      const r = await collectFarm(p, { groupId: ctx.jid });
      if (!r.ok) return ctx.reply("🌾 Não há saldo antigo para receber.");
      return ctx.reply(`💰 ${formatRayGold(r.amount)} recebidos na carteira.`);
    }

    if (["melhorar", "upgrade", "upar"].includes(acao)) {
      if (await blockIfFrozen(ctx, p)) return;
      const r = await upgradeFarm(p, { groupId: ctx.jid });
      if (!r.ok) {
        if (r.reason === "notOwned") return ctx.reply(`🌾 Você ainda não possui uma fazenda.`);
        if (r.reason === "max") return ctx.reply("🏆 Sua fazenda já está no nível máximo.");
        if (r.reason === "gold") return ctx.reply(`💰 O próximo nível custa ${formatRayGold(r.cost)}.`);
        return;
      }
      return ctx.reply(
        `╭━━━ ⬆️ 𝗙𝗔𝗭𝗘𝗡𝗗𝗔 𝗠𝗘𝗟𝗛𝗢𝗥𝗔𝗗𝗔\n` +
        `┃\n` +
        `┣› Nível: ${r.level}\n` +
        `┣› 📦 Armazém: ${r.warehouse}\n` +
        `┣› 🌱 Canteiros: ${r.plots}\n` +
        `┣› 💰 ${formatRayGold(r.cost)}\n` +
        `╰━━━`
      );
    }

    if (["relatorio", "relatório"].includes(acao)) return ctx.reply(buildReport(p, "fazenda"));

    if (!f.active) {
      return ctx.reply(
        `╭━━━ 🌾 𝗙𝗔𝗭𝗘𝗡𝗗𝗔\n` +
        `┃\n` +
        `┣› 💰 ${formatRayGold(FARM_CONFIG.buyPrice)}\n` +
        `┣› 🔓 Requisito: nível ${FARM_CONFIG.requiredPlayerLevel}\n` +
        `┣› 📦 Produção, estoque e mercado próprio\n` +
        `┃\n` +
        `┣› ${ctx.prefixo}fazenda comprar\n` +
        `┣› ${ctx.prefixo}fazenda sementes\n` +
        `┣› ${ctx.prefixo}rayssa\n` +
        `╰━━━`
      );
    }

    const stock = compactFarmStock(p);
    const next = farmNextHarvest(p);
    const focus = FARM_CROPS.find((x) => x.key === f.focus) || FARM_CROPS[0];
    const nextUpgrade = farmUpgradeCost(f);
    const serviceActive = contractIsActive(p, "properties");
    const percent = Math.floor(stock.usage.total / Math.max(1, stock.capacity) * 100);

    return ctx.reply(
      `╭━━━ 🌾 𝗠𝗜𝗡𝗛𝗔 𝗙𝗔𝗭𝗘𝗡𝗗𝗔\n` +
      `┃\n` +
      `┣› 🏷️ Nível ${f.level}/${FARM_CONFIG.maxLevel}\n` +
      `┣› 🌱 Canteiros ${f.plots.length}/${farmPlotCapacity(f)}\n` +
      `┣› 📦 Armazém ${stock.usage.total}/${stock.capacity} • ${percent}%\n` +
      `┣› 🎯 ${focus.emoji} ${focus.name}\n` +
      `┣› ⏳ ${next ? (next.ready ? "Colheita pronta" : `Próxima em ${tempo(next.ms)}`) : "Sem plantio ativo"}\n` +
      `┣› 👩‍💼 Rayssa: ${serviceActive ? `🟢 ${remainingContract(p, "properties")}` : "⚪ sem contrato"}\n` +
      `┃\n` +
      `┣━━━ 📦 𝗘𝗦𝗧𝗢𝗤𝗨𝗘\n` +
      `┣› Sementes: ${estoqueLinha(stock.seeds)}\n` +
      `┣› Produção: ${estoqueLinha(stock.produce)}\n` +
      `┃\n` +
      `┣› ${ctx.prefixo}fazenda sementes\n` +
      `┣› ${ctx.prefixo}fazenda plantar ${focus.key} 1\n` +
      `┣› ${ctx.prefixo}fazenda colher\n` +
      `┣› ${ctx.prefixo}fazenda relatorio\n` +
      (nextUpgrade ? `┣› ${ctx.prefixo}fazenda melhorar • ${formatRayGold(nextUpgrade)}\n` : `┣› 🏆 Nível máximo\n`) +
      `┣› ${ctx.prefixo}rayssa • gestão e contratos\n` +
      `╰━━━`
    );
  },
};
