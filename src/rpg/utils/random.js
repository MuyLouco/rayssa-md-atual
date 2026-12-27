// ════════════════════════════════════════════════════════
//   RPG — utils/random.js
//   Geração de números aleatórios e sorteios ponderados.
//   Centraliza toda aleatoriedade do RPG (F2.001 §14, §32).
// ════════════════════════════════════════════════════════

/** Inteiro aleatório entre min e max (inclusivos). */
function randInt(min, max) {
  min = Math.ceil(min);
  max = Math.floor(max);
  if (max <= min) return min;
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

/** Float aleatório entre min e max. */
function randFloat(min, max) {
  return Math.random() * (max - min) + min;
}

/** true com a probabilidade dada (0-100). */
function chance(percent) {
  return Math.random() * 100 < percent;
}

/** Escolhe um elemento aleatório de uma lista. */
function pick(list) {
  if (!Array.isArray(list) || list.length === 0) return null;
  return list[randInt(0, list.length - 1)];
}

/**
 * Sorteio ponderado. table = { chave: peso, ... }
 * Retorna a chave sorteada respeitando os pesos (em %, não precisa somar 100).
 */
function weightedPick(table) {
  const entries = Object.entries(table);
  const total = entries.reduce((s, [, w]) => s + w, 0);
  if (total <= 0) return entries[0]?.[0] ?? null;
  let roll = Math.random() * total;
  for (const [key, weight] of entries) {
    if (roll < weight) return key;
    roll -= weight;
  }
  return entries[entries.length - 1][0];
}

/** Clampa um valor entre min e max, sempre retornando inteiro seguro (nunca NaN/Infinity). */
function clampInt(value, min, max) {
  let v = Number(value);
  if (!Number.isFinite(v)) v = min;
  v = Math.floor(v);
  if (v < min) v = min;
  if (v > max) v = max;
  return v;
}

export { randInt, randFloat, chance, pick, weightedPick, clampInt };
