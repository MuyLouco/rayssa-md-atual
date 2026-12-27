// ════════════════════════════════════════════════════════
//   RPG — utils/id.js
// ════════════════════════════════════════════════════════

let counter = 0;

/** Gera um id único o suficiente para itens/logs/confirmações dentro do processo. */
function generateId(prefix = "id") {
  counter = (counter + 1) % 1_000_000;
  return `${prefix}_${Date.now().toString(36)}_${counter.toString(36)}`;
}

export { generateId };
