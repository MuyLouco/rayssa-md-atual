const A_UPPER = 0x1d5d4;
const A_LOWER = 0x1d5ee;
const D_ZERO  = 0x1d7ec;

function boldSans(text) {
  let out = "";
  for (const ch of String(text)) {
    const code = ch.codePointAt(0);
    if (code >= 65 && code <= 90) out += String.fromCodePoint(A_UPPER + (code - 65));
    else if (code >= 97 && code <= 122) out += String.fromCodePoint(A_LOWER + (code - 97));
    else if (code >= 48 && code <= 57) out += String.fromCodePoint(D_ZERO + (code - 48));
    else out += ch;
  }
  return out;
}

// Visual novo do Ray City: estrutura quando há dados, sem caixa em volta.
function box(emoji, titulo, linhas = []) {
  const out = [`𑁍༺ ${emoji} *${String(titulo).toUpperCase()}* ༻𑁍`, ``];
  for (const l of linhas) {
    if (l === null || l === undefined) out.push(``);
    else out.push(String(l)
      .replace(/^\s*[├┣]\s*›?\s*/u, '')
      .replace(/^\s*[│┃]\s*/u, ''));
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

function boxSections(emoji, titulo, sections = []) {
  const out = [`𑁍༺ ${emoji} *${String(titulo).toUpperCase()}* ༻𑁍`];
  for (const sec of sections) {
    out.push(``);
    if (sec.titulo) out.push(`𑁍 *${sec.emoji || "◈"} ${String(sec.titulo).toUpperCase()}*`);
    for (const l of sec.linhas || []) out.push(String(l)
      .replace(/^\s*[├┣]\s*›?\s*/u, '')
      .replace(/^\s*[│┃]\s*/u, ''));
  }
  return out.join("\n").replace(/\n{3,}/g, "\n\n").trim();
}

function progressBar(current, total, size = 8) {
  const safeTotal = Math.max(1, Number(total) || 1);
  const ratio = Math.max(0, Math.min(1, (Number(current) || 0) / safeTotal));
  const filled = Math.round(ratio * size);
  return `${"▰".repeat(filled)}${"▱".repeat(size - filled)}`;
}

export { boldSans, box, boxSections, progressBar };
