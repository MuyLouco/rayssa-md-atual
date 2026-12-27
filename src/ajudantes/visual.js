import { bold as __rmd_bold } from '../nucleo/ui_visual.js';

// RAYSSA MD — Visual v9
// Identidade aprovada: sem caixona, sem divisórias longas, informação respirando.

const SEP = ``;
const FOOTER = ``;
const H = (emoji, titulo) => `𑁍 *${emoji} ${String(titulo).toUpperCase()}*`;
const L = (txt) => `${txt}`;
const I = (cmd) => `┃֪࣪𝆺᮫𝅥✧ ${String(cmd).trim().split(/\s+/)[0]}`;

function topo(titulo, emoji = '🩷') {
  return `𑁍༺ ${emoji} *${String(titulo).toUpperCase()}* ༻𑁍`;
}
function base() { return ``; }
function rodape() { return ``; }

function limparLinha(v) {
  return String(v)
    .replace(/^\s*[├┣]\s*›?\s*/u, '')
    .replace(/^\s*[│┃]\s*/u, '')
    .replace(/^\s*[╭╰][━─═\s]*/u, '')
    .replace(/[╮╯]\s*$/u, '')
    .trimEnd();
}

function painel({ titulo, emoji = '🩷', header = [], secoes = [], extras = [] }) {
  const out = [topo(titulo, emoji)];
  const hs = header.map(limparLinha).filter(Boolean);
  if (hs.length) out.push('', ...hs);

  for (const s of secoes) {
    const itens = (s.itens || []).map(limparLinha).filter(Boolean);
    if (!itens.length && !s.nota) continue;
    out.push('', H(s.emoji || '𑁍', s.titulo));
    if (s.nota) out.push(String(s.nota));
    for (const it of itens) out.push(it);
  }

  const ex = extras.map(limparLinha).filter(Boolean);
  if (ex.length) out.push('', ...ex);
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

function card({ titulo, emoji = '🩷', linhas = [] }) {
  const clean = linhas.map(l => l == null ? '' : limparLinha(l));
  return [topo(titulo, emoji), '', ...clean]
    .join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

function dot(b) { return b ? '✅' : '❌'; }

export { H, SEP, I, L, FOOTER, topo, base, rodape, painel, card, dot };
