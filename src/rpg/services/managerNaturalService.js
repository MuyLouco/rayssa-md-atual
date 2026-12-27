import { ensureRpgPlayer, blockIfFrozen } from "../utils/guard.js";
import {
  setManagerAutoSell,
  resolveManagerDecision,
  buildReport,
  upgradeFarm,
  upgradeCompany,
} from "./passiveEconomyService.js";
import {
  buildCenter,
  buildServiceReport,
  hireService,
  cancelService,
  contractIsActive,
  remainingContract,
  setPropertyAutoSpend,
  setPropertyReserve,
  setFinanceTarget,
  setInvestmentProfile,
  setInvestmentMax,
  setInvestmentReserve,
  recordServiceAction,
  ensureManagementState,
} from "./rayssaManagementService.js";
import { formatRayGold } from "../config/raycity.config.js";

const norm = (v) => String(v || "")
  .toLowerCase()
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/[^a-z0-9%$\s]/g, " ")
  .replace(/\s+/g, " ")
  .trim();

function areaFromText(t) {
  if (/\bfazend\w*\b|\bfarm\b/.test(t)) return "farm";
  if (/\bpatrimon\w*\b|\bpropriedad\w*\b|\bimove\w*\b/.test(t)) return "properties";
  if (/\bempresa\w*\b|\bnegocio\w*\b/.test(t)) return "company";
  if (/\bfinanceir\w*\b|\bfinanc\w*\b|\bdinheiro\b|\bcarteira\b|\bbanco\b|\bsaldo\b/.test(t)) return "finance";
  if (/\binvest\w*\b|\baplicac\w*\b/.test(t)) return "investments";
  return null;
}

function serviceArea(area) {
  if (area === "farm" || area === "company") return "properties";
  return area;
}

function pctFromText(t) {
  const m = t.match(/(\d{1,3})\s*%/);
  if (m) return Math.max(0, Math.min(80, Number(m[1])));
  if (/\bmetade\b/.test(t)) return 50;
  if (/\bum quarto\b/.test(t)) return 25;
  if (/\btres quartos\b/.test(t)) return 75;
  if (/\btudo\b|\bmaximo\b/.test(t)) return 80;
  if (/\bnada\b|\bzero\b/.test(t)) return 0;
  return null;
}

function moneyFromText(t) {
  const m = t.match(/(?:r\$\s*)?(\d[\d.]*)\s*(k|mil)?\b/i);
  if (!m) return null;
  let value = Number(String(m[1]).replace(/\./g, ""));
  if (!Number.isFinite(value)) return null;
  if (m[2]) value *= 1000;
  return Math.floor(value);
}

function hoursFromText(t) {
  const m = t.match(/\b(1|3|6)\s*(?:h|hora|horas)\b/);
  return m ? Number(m[1]) : null;
}

function isReportRequest(t) {
  return /\brelator\w*\b|\bcomo\s+(?:ta|esta|anda)\b|\bquanto\b.*\b(?:rendeu|lucrou|produziu|vendeu|tenho|tem)\b|\b(resumo|situacao|mostra|mostrar|ver|ve)\b/.test(t);
}

function wantsYes(t) {
  return /\b(sim|pode|autoriza|autorizo|faz|manda|compra|melhora|vende)\b/.test(t) && !/\bnao\b/.test(t);
}

function wantsNo(t) {
  return /\b(nao|deixa|cancela|recusa|segura|guarda|mantem)\b/.test(t);
}

function asksContracts(t) {
  return /\bcontratos?\b|\bservicos?\b|\bgestao\b|\bgerente\b/.test(t) && !/\bcontrat\w*\b/.test(t);
}

async function replyDecisionResult(ctx, r) {
  if (!r.ok) {
    if (r.reason === "none") return ctx.reply("✅ Nenhuma decisão pendente.");
    if (r.reason === "gold") return ctx.reply("💰 O saldo não cobre essa autorização agora.");
    return ctx.reply("⚠️ Não consegui concluir essa decisão agora.");
  }
  if (r.action === "declined") return ctx.reply("👌 Tudo bem. Mantive como estava.");
  if (r.action === "sold") return ctx.reply(`💰 Venda concluída • ${r.sale.qty} ${r.sale.crop.name} • ${formatRayGold(r.sale.revenue)}.`);
  if (r.action === "restocked") return ctx.reply(`🌱 Reposição concluída • ${r.restock.qty} ${r.restock.crop.name} • ${formatRayGold(r.restock.cost)}.`);
  if (r.action === "farm_upgraded") return ctx.reply(`⬆️ Fazenda melhorada para Nv.${r.upgrade.level} • ${formatRayGold(r.upgrade.cost)}.`);
  if (r.action === "company_upgraded") return ctx.reply(`🏢 Empresa melhorada para Nv.${r.upgrade.level} • ${formatRayGold(r.upgrade.cost)}.`);
  return ctx.reply("✅ Feito.");
}

async function tratarGerenteNatural(ctx, pergunta) {
  if (!ctx?.eGrupo) return false;
  const t = norm(pergunta);
  if (!t) return false;

  // Só captura falas realmente ligadas à vida financeira/gestão da RAY CITY.
  const hasDomain = /(fazend\w*|farm|empresa\w*|negocio\w*|patrimon\w*|propriedad\w*|dinheiro|financeir\w*|financ\w*|carteira|banco|invest\w*|aplicac\w*|armaz\w*|semente\w*|contrato\w*|gerente|gestao|relator\w*)/.test(t);
  if (!hasDomain) return false;

  const area = areaFromText(t);

  // Ajuda local de emergência caso o provedor da IA esteja fora.
  // A rota normal passa pela IA real primeiro.
  if (/\b(ganh\w*|faz\w*|consegu\w*|arrum\w*)\b.*\b(dinheiro|gold|grana|renda)\b|\b(dinheiro|gold|grana|renda)\b.*\b(ganh\w*|faz\w*|consegu\w*|arrum\w*)\b/.test(t)) {
    const p = await ensureRpgPlayer(ctx); if (!p) return true;
    const wallet = Number(p.economy?.wallet || 0);
    const bank = Number(p.economy?.bank || 0);
    await ctx.reply(
      `╭━━━ 💰 *GANHAR GOLD*\n` +
      `┃\n` +
      `┣› ⚡ Agora: *${ctx.prefixo}trabalhar*\n` +
      `┣› ⛏️ Com ferramenta: *${ctx.prefixo}minerar*\n` +
      `┣› 🎣 Alternativas: *${ctx.prefixo}pescar* • *${ctx.prefixo}lenhar*\n` +
      `┣› 🌾 Renda offline: Fazenda • Empresa • Investimentos\n` +
      `┃\n` +
      `┣› Sua carteira: ${formatRayGold(wallet)}\n` +
      `┣› Seu banco: ${formatRayGold(bank)}\n` +
      `╰› 💡 Me pergunta qual caminho vale mais pro seu nível.`
    );
    return true;
  }

  // Central / contratos.
  if (asksContracts(t) && !isReportRequest(t)) {
    const p = await ensureRpgPlayer(ctx); if (!p) return true;
    await ctx.reply(buildCenter(p, ctx.prefixo));
    return true;
  }

  // Relatórios aceitam erros simples: relatorio/relatório, fazenda/fazends etc.
  if (isReportRequest(t)) {
    const p = await ensureRpgPlayer(ctx); if (!p) return true;
    await ctx.react("📊").catch(() => {});
    if (area === "farm") await ctx.reply(buildReport(p, "fazenda"));
    else if (area === "company") await ctx.reply(buildReport(p, "empresa"));
    else await ctx.reply(buildServiceReport(p, serviceArea(area) || "properties"));
    return true;
  }

  // Ordem DIRETA do jogador: orçamento automático NÃO é exigido.
  // "Rayssa melhore minha fazenda" já autoriza essa única melhoria.
  if (/\b(melhor\w*|upgrade\w*|upa\w*)\b/.test(t) && (area === "farm" || area === "company")) {
    const p = await ensureRpgPlayer(ctx); if (!p) return true;
    if (await blockIfFrozen(ctx, p)) return true;

    if (!contractIsActive(p, "properties")) {
      await ctx.reply(
        `╭━━━ 🔒 *GESTÃO DE PATRIMÔNIO*\n` +
        `┣› Pra eu executar melhorias por você, preciso estar contratada.\n` +
        `╰› Use: *${ctx.prefixo}rayssa contratar patrimonio 1h*`
      );
      return true;
    }

    if (area === "farm") {
      const r = await upgradeFarm(p, { groupId: ctx.jid });
      if (!r.ok) {
        if (r.reason === "notOwned") return ctx.reply("🌾 Você ainda não possui uma fazenda.");
        if (r.reason === "max") return ctx.reply("🏆 Sua fazenda já está no nível máximo.");
        if (r.reason === "gold") return ctx.reply(`💰 O próximo upgrade custa *${formatRayGold(r.cost)}*. Falta Gold na carteira.`);
        return ctx.reply("⚠️ Não consegui melhorar a fazenda agora.");
      }
      await recordServiceAction(p, "properties", "farm_upgrade", { level: r.level, cost: r.cost, source: "direct_fallback" });
      await ctx.reply(
        `╭━━━ 🌾 *FAZENDA MELHORADA*\n` +
        `┣› ⬆️ Novo nível: *${r.level}*\n` +
        `┣› 💰 Investimento: *${formatRayGold(r.cost)}*\n` +
        `┣› 📦 Armazém: *${r.warehouse}* espaços\n` +
        `╰› 🌱 Canteiros: *${r.plots}*`
      );
      return true;
    }

    const r = await upgradeCompany(p, { groupId: ctx.jid });
    if (!r.ok) {
      if (r.reason === "notOwned") return ctx.reply("🏢 Você ainda não possui uma empresa.");
      if (r.reason === "max") return ctx.reply("🏆 Sua empresa já está no nível máximo.");
      if (r.reason === "gold") return ctx.reply(`💰 O próximo upgrade custa *${formatRayGold(r.cost)}*. Falta Gold na carteira.`);
      return ctx.reply("⚠️ Não consegui melhorar a empresa agora.");
    }
    await recordServiceAction(p, "properties", "company_upgrade", { level: r.level, cost: r.cost, source: "direct_fallback" });
    await ctx.reply(
      `╭━━━ 🏢 *EMPRESA MELHORADA*\n` +
      `┣› ⬆️ Novo nível: *${r.level}*\n` +
      `╰› 💰 Investimento: *${formatRayGold(r.cost)}*`
    );
    return true;
  }

  // Resposta natural para uma decisão que a Rayssa deixou pendente.
  if (/\b(decis\w*|pode|autoriza|autorizo|sim|nao|vende|compra|melhora)\b/.test(t) && (wantsYes(t) || wantsNo(t))) {
    const p = await ensureRpgPlayer(ctx); if (!p) return true;
    if (await blockIfFrozen(ctx, p)) return true;
    const r = await resolveManagerDecision(p, wantsYes(t) ? "1" : "2", { groupId: ctx.jid });
    if (r.ok || r.reason !== "none") {
      await replyDecisionResult(ctx, r);
      return true;
    }
  }

  // Contratação: "Rayssa cuida do meu dinheiro por 3h", "contrata investimentos 6h"...
  if (/\bcontrat\w*\b|\bcuida\w*\b|\btoma conta\b|\bgerencia\w*\b|\badministra\w*\b/.test(t)) {
    const target = serviceArea(area);
    if (target && ["properties", "finance", "investments"].includes(target)) {
      const p = await ensureRpgPlayer(ctx); if (!p) return true;
      if (await blockIfFrozen(ctx, p)) return true;
      const hours = hoursFromText(t);
      if (!hours) {
        const label = target === "properties" ? "patrimônio" : target === "finance" ? "financeiro" : "investimentos";
        await ctx.reply(`👩‍💼 Por quanto tempo? 1h, 3h ou 6h.\nEx.: “Rayssa cuida do ${label} por 3h”.`);
        return true;
      }
      const r = await hireService(p, target, hours, { groupId: ctx.jid });
      if (!r.ok) {
        if (r.reason === "active") await ctx.reply(`🟢 ${r.def?.name || "Contrato"} já está ativo • ${r.remaining}.`);
        else if (r.reason === "property") await ctx.reply("🏡 Você ainda não possui uma propriedade para eu administrar.");
        else if (r.reason === "level") await ctx.reply(`🔒 Esse serviço libera no nível ${r.level}.`);
        else if (r.reason === "gold") await ctx.reply(`💰 O contrato custa ${formatRayGold(r.cost)}.`);
        else await ctx.reply("⏱️ Os contratos disponíveis são 1h, 3h ou 6h.");
        return true;
      }
      await ctx.reply(`👩‍💼 ${r.def.emoji} *${r.def.name}* ativo por ${r.hours}h • ${formatRayGold(r.price)}.`);
      return true;
    }
  }

  // Encerrar contrato naturalmente.
  if (/\b(parar|cancela\w*|encerra\w*|para de cuidar)\b/.test(t) && area) {
    const p = await ensureRpgPlayer(ctx); if (!p) return true;
    if (await blockIfFrozen(ctx, p)) return true;
    const r = await cancelService(p, serviceArea(area));
    await ctx.reply(r.ok ? "🛑 Contrato encerrado." : "⚪ Não há contrato ativo nessa área.");
    return true;
  }

  // Venda automática da fazenda.
  if (/\bvend\w*\b/.test(t) && /\b(produc\w*|colheit\w*|fazend\w*)\b/.test(t)) {
    const pct = pctFromText(t);
    if (pct !== null) {
      const p = await ensureRpgPlayer(ctx); if (!p) return true;
      if (await blockIfFrozen(ctx, p)) return true;
      const r = await setManagerAutoSell(p, pct);
      await ctx.reply(`💵 Venda automática da fazenda: *${r.pct}%*.`);
      return true;
    }
  }

  // Orçamento AUTÔNOMO: só entra quando o jogador realmente fala em
  // limite/orçamento/gasto automático. Ordens diretas de melhoria não passam aqui.
  if (/\b(orcament\w*|limite\w*|automatic\w*|pode gastar|gastar ate|gaste ate)\b/.test(t) && /\b(fazend\w*|empresa\w*|patrimon\w*|semente\w*|propriedad\w*)\b/.test(t)) {
    const value = moneyFromText(t);
    const p = await ensureRpgPlayer(ctx); if (!p) return true;
    if (await blockIfFrozen(ctx, p)) return true;
    if (value === null) {
      const atual = ensureManagementState(p).serviceSettings.properties.autoSpendLimit;
      await ctx.reply(
        `🏡 *ORÇAMENTO AUTOMÁTICO*\n` +
        `Atual: *${formatRayGold(atual)}*\n` +
        `Diga um valor, ex.: “Rayssa pode gastar até 20000 na fazenda”.`
      );
      return true;
    }
    const set = await setPropertyAutoSpend(p, value);
    await ctx.reply(
      `╭━━━ 🏡 *AUTONOMIA ATUALIZADA*\n` +
      `┣› 💳 Limite automático: *${formatRayGold(set)}*\n` +
      `┣› 🤖 Uso: reposições e melhorias quando fizer sentido\n` +
      `╰› 🔐 Ordens diretas continuam independentes desse limite.`
    );
    return true;
  }

  // Reserva mínima do patrimônio.
  if (/\breserv\w*\b/.test(t) && /\b(carteira|patrimon\w*|fazend\w*|empresa\w*)\b/.test(t)) {
    const value = moneyFromText(t);
    if (value !== null) {
      const p = await ensureRpgPlayer(ctx); if (!p) return true;
      const set = await setPropertyReserve(p, value);
      await ctx.reply(`🏡 Reserva mínima da carteira: *${formatRayGold(set)}*.`);
      return true;
    }
  }

  // Meta de carteira do financeiro.
  if (/\b(meta|deixa|mantem)\b/.test(t) && /\bcarteira\b/.test(t)) {
    const value = moneyFromText(t);
    if (value !== null) {
      const p = await ensureRpgPlayer(ctx); if (!p) return true;
      const set = await setFinanceTarget(p, value);
      await ctx.reply(`💳 Vou trabalhar com uma meta de *${formatRayGold(set)}* na carteira.`);
      return true;
    }
  }

  // Perfil de investimentos.
  const profile = ["conservador", "equilibrado", "agressivo"].find((x) => t.includes(x));
  if (profile && /\binvest\w*\b|\baplicac\w*\b/.test(t)) {
    const p = await ensureRpgPlayer(ctx); if (!p) return true;
    const r = await setInvestmentProfile(p, profile);
    await ctx.reply(`📈 Perfil de investimentos: *${r.profile}*.`);
    return true;
  }

  // Limite por aplicação.
  if (/\b(maximo|max|limite)\b/.test(t) && /\binvest\w*\b|\baplicac\w*\b/.test(t)) {
    const value = moneyFromText(t);
    if (value !== null) {
      const p = await ensureRpgPlayer(ctx); if (!p) return true;
      const set = await setInvestmentMax(p, value);
      await ctx.reply(`📈 Máximo por aplicação: *${formatRayGold(set)}*.`);
      return true;
    }
  }

  // Reserva dos investimentos.
  if (/\breserv\w*\b/.test(t) && /\binvest\w*\b|\bbanco\b/.test(t)) {
    const value = moneyFromText(t);
    if (value !== null) {
      const p = await ensureRpgPlayer(ctx); if (!p) return true;
      const set = await setInvestmentReserve(p, value);
      await ctx.reply(`📈 Reserva protegida no banco: *${formatRayGold(set)}*.`);
      return true;
    }
  }

  // Pergunta simples de status sem pedir relatório completo.
  if (area && /\b(cuida|cuidando|ativo|trabalhando)\b/.test(t)) {
    const p = await ensureRpgPlayer(ctx); if (!p) return true;
    const key = serviceArea(area);
    if (contractIsActive(p, key)) await ctx.reply(`🟢 Estou cuidando de ${key === "properties" ? "patrimônio" : key === "finance" ? "finanças" : "investimentos"} • ${remainingContract(p, key)}.`);
    else await ctx.reply("⚪ Esse serviço não está contratado agora.");
    return true;
  }

  return false;
}

export { tratarGerenteNatural };
