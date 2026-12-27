// ════════════════════════════════════════════════════════
//   RPG — utils/format.js
//   Formatação padronizada de Gold (inteiro, sem decimal) e tempo.
//   F2.001 §32: "Todos os valores de Gold devem ser inteiros.
//   Nunca exibir decimal."
// ════════════════════════════════════════════════════════

/** Formata um valor de Gold: inteiro, separado por ponto de milhar. */
function formatGold(value) {
  const n = Math.floor(Number(value) || 0);
  return n.toLocaleString("pt-BR");
}

/** Formata minutos restantes em texto legível ("18 minutos", "1h 5min"). */
function formatMinutes(totalMinutes) {
  const m = Math.max(0, Math.ceil(totalMinutes));
  if (m < 60) return `${m} minuto${m === 1 ? "" : "s"}`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest > 0 ? `${h}h ${rest}min` : `${h}h`;
}

/** Converte um JID de WhatsApp em menção "@numero". */
function mentionTag(jid) {
  const num = String(jid || "").split("@")[0];
  return `@${num}`;
}

export { formatGold, formatMinutes, mentionTag };
