// ════════════════════════════════════════════════════════
//   RPG — services/financeService.js
//   F2.001 §98: serviço financeiro central. Nenhum outro módulo
//   deve alterar wallet/bank diretamente — sempre por aqui.
//   Garante: nunca saldo negativo, nunca NaN, sempre histórico.
// ════════════════════════════════════════════════════════

import { economyConfig } from "../config/economy.config.js";
import { RAYCITY_BANK_FEES } from "../config/raycity.config.js";
import { clampInt } from "../utils/random.js";
import { saveData } from "./persistenceService.js";
import { logFinance } from "./logService.js";

function safeAmount(value) {
  const n = Math.floor(Number(value));
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(n, economyConfig.maxTransaction);
}

function pushHistory(player, entry) {
  player.economy.history.unshift({ ...entry, at: Date.now() });
  if (player.economy.history.length > economyConfig.financialHistoryLimit) {
    player.economy.history.length = economyConfig.financialHistoryLimit;
  }
}

/** Adiciona Gold à Carteira (ganhos de atividades, caixas, etc.) */
async function addGold(ctx, player, amount, { reason = "ganho", category = "activity", groupId, save = true } = {}) {
  const value = safeAmount(amount);
  if (value <= 0) return { applied: 0, wallet: player.economy.wallet };
  const before = player.economy.wallet;
  player.economy.wallet += value;
  player.economy.totalEarned += value;
  player.economy.netProfit += value;
  pushHistory(player, { type: "credit", reason, category, amount: value, walletBefore: before, walletAfter: player.economy.wallet });
  logFinance({ groupId, playerId: player.id, type: reason, amount: value, walletBefore: before, walletAfter: player.economy.wallet, status: "success" });
  if (save) await saveData({ critical: true });
  return { applied: value, wallet: player.economy.wallet };
}

/**
 * Remove Gold da Carteira. Nunca deixa saldo negativo (F2.001 §71/§99).
 * Retorna { ok, applied } — ok=false se saldo insuficiente.
 */
async function removeGold(ctx, player, amount, { reason = "gasto", category = "shop", groupId, save = true, allowPartial = false } = {}) {
  const value = safeAmount(amount);
  if (value <= 0) return { ok: true, applied: 0, wallet: player.economy.wallet };
  const before = player.economy.wallet;
  if (player.economy.wallet < value) {
    if (!allowPartial) {
      return { ok: false, applied: 0, wallet: player.economy.wallet };
    }
  }
  const applied = allowPartial ? Math.min(value, player.economy.wallet) : value;
  if (player.economy.wallet < applied) return { ok: false, applied: 0, wallet: player.economy.wallet };

  player.economy.wallet -= applied;
  player.economy.totalSpent += applied;
  player.economy.netProfit -= applied;
  pushHistory(player, { type: "debit", reason, category, amount: applied, walletBefore: before, walletAfter: player.economy.wallet });
  logFinance({ groupId, playerId: player.id, type: reason, amount: applied, walletBefore: before, walletAfter: player.economy.wallet, status: "success" });
  if (save) await saveData({ critical: true });
  return { ok: true, applied, wallet: player.economy.wallet };
}

/** Depósito: Carteira → Banco (F2.001 §6). */
async function deposit(ctx, player, amount, { groupId } = {}) {
  const value = safeAmount(amount);
  if (value <= 0 || value > player.economy.wallet) return { ok: false };
  const fee = Math.floor(value * RAYCITY_BANK_FEES.depositPct / 100);
  const credited = Math.max(0, value - fee);
  player.economy.wallet -= value;
  player.economy.bank += credited;
  player.economy.totalSpent += fee;
  player.economy.netProfit -= fee;
  pushHistory(player, { type: "deposit", amount: value, fee, credited, walletAfter: player.economy.wallet, bankAfter: player.economy.bank });
  logFinance({ groupId, playerId: player.id, type: "deposito", amount: value, status: "success", extra: { fee, credited } });
  await saveData({ critical: true });
  return { ok: true, wallet: player.economy.wallet, bank: player.economy.bank, fee, credited };
}

/** Saque: Banco → Carteira (F2.001 §6). */
async function withdraw(ctx, player, amount, { groupId } = {}) {
  const value = safeAmount(amount);
  if (value <= 0 || value > player.economy.bank) return { ok: false };
  const fee = Math.floor(value * RAYCITY_BANK_FEES.withdrawPct / 100);
  const received = Math.max(0, value - fee);
  player.economy.bank -= value;
  player.economy.wallet += received;
  player.economy.totalSpent += fee;
  player.economy.netProfit -= fee;
  pushHistory(player, { type: "withdraw", amount: value, fee, received, walletAfter: player.economy.wallet, bankAfter: player.economy.bank });
  logFinance({ groupId, playerId: player.id, type: "saque", amount: value, status: "success", extra: { fee, received } });
  await saveData({ critical: true });
  return { ok: true, wallet: player.economy.wallet, bank: player.economy.bank, fee, received };
}

/** Transferência (roubo): retira da carteira da vítima e soma na do ladrão, atômico. */
async function transferGold(ctx, fromPlayer, toPlayer, amount, { reason = "roubo", groupId } = {}) {
  const value = clampInt(amount, 0, fromPlayer.economy.wallet);
  if (value <= 0) return { applied: 0 };

  fromPlayer.economy.wallet -= value;
  fromPlayer.economy.totalLost += value;
  fromPlayer.economy.netProfit -= value;
  pushHistory(fromPlayer, { type: "stolen_from", reason, amount: value, walletAfter: fromPlayer.economy.wallet });

  toPlayer.economy.wallet += value;
  toPlayer.economy.totalStolen += value;
  toPlayer.economy.netProfit += value;
  pushHistory(toPlayer, { type: "stolen_gain", reason, amount: value, walletAfter: toPlayer.economy.wallet });

  logFinance({ groupId, playerId: toPlayer.id, type: reason, amount: value, status: "success", extra: { victim: fromPlayer.id } });
  await saveData({ critical: true });
  return { applied: value };
}

/** Crédito direto no banco para rendas automáticas/gerenciadas. */
async function addBankGold(ctx, player, amount, { reason = "credito_banco", category = "passive", groupId, save = true } = {}) {
  const value = safeAmount(amount);
  if (value <= 0) return { applied: 0, bank: player.economy.bank };
  const before = Number(player.economy.bank || 0);
  player.economy.bank = before + value;
  player.economy.totalEarned += value;
  player.economy.netProfit += value;
  pushHistory(player, { type: "bank_credit", reason, category, amount: value, bankBefore: before, bankAfter: player.economy.bank });
  logFinance({ groupId, playerId: player.id, type: reason, amount: value, status: "success", extra: { bankBefore: before, bankAfter: player.economy.bank } });
  if (save) await saveData({ critical: true });
  return { applied: value, bank: player.economy.bank };
}

/** Débito direto do banco com as mesmas garantias do serviço financeiro. */
async function removeBankGold(ctx, player, amount, { reason = "debito_banco", category = "passive", groupId, save = true } = {}) {
  const value = safeAmount(amount);
  if (value <= 0) return { ok: true, applied: 0, bank: player.economy.bank };
  const before = Number(player.economy.bank || 0);
  if (before < value) return { ok: false, applied: 0, bank: before };
  player.economy.bank = before - value;
  player.economy.totalSpent += value;
  player.economy.netProfit -= value;
  pushHistory(player, { type: "bank_debit", reason, category, amount: value, bankBefore: before, bankAfter: player.economy.bank });
  logFinance({ groupId, playerId: player.id, type: reason, amount: value, status: "success", extra: { bankBefore: before, bankAfter: player.economy.bank } });
  if (save) await saveData({ critical: true });
  return { ok: true, applied: value, bank: player.economy.bank };
}

export { addGold, removeGold, addBankGold, removeBankGold, deposit, withdraw, transferGold, safeAmount };
