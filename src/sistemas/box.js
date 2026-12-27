// Box visual v8 — card limpo, sem caixa em volta do texto.
function box(titulo, linhas = []) {
  const itens = (Array.isArray(linhas) ? linhas : [linhas])
    .filter(l => l !== undefined && l !== null)
    .map(l => String(l));

  const out = [];
  if (titulo) out.push(String(titulo), "━━━━━━━━━━━━━━", "");

  for (const l of itens) out.push(l);

  return out.join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
export { box };
