import { logger } from "../ferramentas/logger.js";
import * as saldo from "./saldo.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — sistemas/lealdade.js                      \\
//   Sistema "ultra inteligente" de fidelidade.            \\
//                                                          \\
//   Modelos:                                               \\
//     • Tier do usuário (bronze/prata/ouro/diamante)       \\
//       baseado em gasto_total acumulado em RC.            \\
//     • Cashback automático em RC a cada compra.           \\
//     • Créditos de "cortesia" (aluguel 24h grátis)        \\
//       ganhos por marcos de gasto + por recargas grandes. \\
//     • Cortesia "primeira vez" 3d (aluguel.js) continua   \\
//       sendo só do primeiro uso, totalmente separada.     \\
// ════════════════════════════════════════════════════════ \\




// ── TIERS ┣━━━━━━━━━━━━━━
// minRC = gasto acumulado em RC para entrar nesse tier
// cashback = % devolvido em RC em CADA compra (volta pro saldo)
// bonusRecargaPct = % a mais de RC creditado em CADA recarga
// cortesiaMarcoRC = a cada X RC gastos, ganha 1 cortesia
const TIERS = [
  { id: "bronze",   nome: "🥉 Bronze",   minRC:   0, cashback: 0.00, bonusRecargaPct: 0.00, cortesiaMarcoRC: 100 },
  { id: "prata",    nome: "🥈 Prata",    minRC:  30, cashback: 0.03, bonusRecargaPct: 0.02, cortesiaMarcoRC:  80 },
  { id: "ouro",     nome: "🥇 Ouro",     minRC: 100, cashback: 0.05, bonusRecargaPct: 0.05, cortesiaMarcoRC:  60 },
  { id: "diamante", nome: "💎 Diamante", minRC: 300, cashback: 0.08, bonusRecargaPct: 0.10, cortesiaMarcoRC:  40 },
];

function tierDe(gastoTotalRC) {
  let cur = TIERS[0];
  for (const t of TIERS) if (gastoTotalRC >= t.minRC) cur = t;
  return cur;
}

function proximoTier(gastoTotalRC) {
  for (const t of TIERS) if (gastoTotalRC < t.minRC) return t;
  return null;
}

function infoLealdade(userJid) {
  const u = saldo.getInfoSaldo(userJid) || { gasto_total: 0, recarga_total: 0, cortesia: 0 };
  const gasto = Number(u.gasto_total || 0);
  const cur   = tierDe(gasto);
  const prox  = proximoTier(gasto);
  return {
    tier:           cur,
    proximo:        prox,
    gastoTotalRC:   gasto,
    recargaTotalRC: Number(u.recarga_total || 0),
    cortesias:      Number(u.cortesia || 0),
    faltaProx:      prox ? Math.max(0, prox.minRC - gasto) : 0,
  };
}

// ── PROCESSAR COMPRA ┣━━━━━━━━━━━━━━
/**
 * Aplica cashback e atualiza tier após uma compra com saldo.
 * É chamado AUTOMATICAMENTE por saldo.pagarComSaldo — não chame manualmente.
 */
function processarCompra(userJid, valorRC, produto = "", referencia = "") {
  const u = saldo.getInfoSaldo(userJid);
  if (!u) return { cashback: 0, bonus: 0, tier: null };

  const gastoAtual = Number(u.gasto_total || 0);   // já inclui esta compra (saldo.js incrementou antes)
  const gastoAntes = gastoAtual - Number(valorRC);

  const tier = tierDe(gastoAtual);
  const Q = saldo._Q;

  // cashback
  let cashback = 0;
  if (tier.cashback > 0) {
    cashback = Math.round(Number(valorRC) * tier.cashback * 100) / 100;
    if (cashback > 0) {
      saldo.adicionarSaldo(userJid, cashback,
        `Cashback ${tier.nome} (${Math.round(tier.cashback*100)}%) de ${produto}`,
        referencia, "cashback");
    }
  }

  // promoção de tier?
  if (u.tier !== tier.id) {
    try { Q.setTier.run(tier.id, userJid); } catch {}
    logger?.info?.(`[LEALDADE] ${userJid} promovido a ${tier.id}`);
  }

  // marcos de cortesia (a cada cortesiaMarcoRC gastos → 1 cortesia)
  // ganha quantas vezes "passar" a barreira nesta compra
  const marco   = tier.cortesiaMarcoRC;
  const marcosA = Math.floor(gastoAntes / marco);
  const marcosD = Math.floor(gastoAtual / marco);
  const novosCort = Math.max(0, marcosD - marcosA);
  if (novosCort > 0) {
    saldo.adicionarCortesia(userJid, novosCort,
      `marco de gasto (${marco} RC × ${novosCort})`);
  }

  return {
    cashback,
    bonus:  novosCort,
    tier,
    novosCortesia: novosCort,
  };
}

// ── PROCESSAR RECARGA ┣━━━━━━━━━━━━━━
/**
 * Aplica bônus de recarga (% extra em RC, baseado no tier ATUAL).
 * Chamado por saldo.recarregarSaldo após o crédito.
 */
function processarRecarga(userJid, valorRC) {
  const u = saldo.getInfoSaldo(userJid);
  if (!u) return { bonus: 0 };
  const tier = tierDe(Number(u.gasto_total || 0));

  let bonus = 0;
  if (tier.bonusRecargaPct > 0) {
    bonus = Math.round(Number(valorRC) * tier.bonusRecargaPct * 100) / 100;
    if (bonus > 0) {
      saldo.adicionarSaldo(userJid, bonus,
        `Bônus de recarga ${tier.nome} (+${Math.round(tier.bonusRecargaPct*100)}%)`,
        "bonus-recarga", "bonus");
    }
  }

  // recargas grandes (≥ 50 RC) dão +1 crédito de cortesia
  if (Number(valorRC) >= 50) {
    saldo.adicionarCortesia(userJid, 1, "recarga ≥ 50 RC");
  }

  return { bonus, tier };
}

// ── RESUMO BONITO P/ UI ┣━━━━━━━━━━━━━━
function resumoTexto(userJid) {
  const i = infoLealdade(userJid);
  const linhas = [
    `🏅 Nível: *${i.tier.nome}*`,
    `🪙 Saldo: ${saldo.fmtRC(saldo.getSaldo(userJid))}`,
    `💸 Gasto total: ${saldo.fmtRC(i.gastoTotalRC)}`,
    `🎁 Cortesias: *${i.cortesias}* (cada uma = 24h de aluguel grátis)`,
  ];
  if (i.proximo) {
    linhas.push(`📈 Para *${i.proximo.nome}*: gaste mais ${saldo.fmtRC(i.faltaProx)}`);
  } else {
    linhas.push(`👑 Nível máximo atingido!`);
  }
  if (i.tier.cashback > 0)        linhas.push(`💰 Cashback atual: ${Math.round(i.tier.cashback*100)}%`);
  if (i.tier.bonusRecargaPct > 0) linhas.push(`🎯 Bônus recarga: +${Math.round(i.tier.bonusRecargaPct*100)}%`);
  linhas.push(`🛒 Cortesia bônus: 1 a cada ${i.tier.cortesiaMarcoRC} RC gastos`);
  return linhas.join("\n");
}

export { TIERS, tierDe, proximoTier, infoLealdade, processarCompra, processarRecarga, resumoTexto };

const lealdadeApi = {
  TIERS: TIERS,
  tierDe: tierDe,
  proximoTier: proximoTier,
  infoLealdade: infoLealdade,
  processarCompra: processarCompra,
  processarRecarga: processarRecarga,
  resumoTexto: resumoTexto,
};
export default lealdadeApi;
