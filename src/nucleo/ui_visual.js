// RAYSSA MD • UI Visual v8
// Reforma estrutural: sem moldura fixa "RAY MD" em toda resposta.
// Textos antigos com caixas ASCII são normalizados para o visual novo.

const BOLD_MAP = {a:'𝐚',b:'𝐛',c:'𝐜',d:'𝐝',e:'𝐞',f:'𝐟',g:'𝐠',h:'𝐡',i:'𝐢',j:'𝐣',k:'𝐤',l:'𝐥',m:'𝐦',n:'𝐧',o:'𝐨',p:'𝐩',q:'𝐪',r:'𝐫',s:'𝐬',t:'𝐭',u:'𝐮',v:'𝐯',w:'𝐰',x:'𝐱',y:'𝐲',z:'𝐳',A:'𝐀',B:'𝐁',C:'𝐂',D:'𝐃',E:'𝐄',F:'𝐅',G:'𝐆',H:'𝐇',I:'𝐈',J:'𝐉',K:'𝐊',L:'𝐋',M:'𝐌',N:'𝐍',O:'𝐎',P:'𝐏',Q:'𝐐',R:'𝐑',S:'𝐒',T:'𝐓',U:'𝐔',V:'𝐕',W:'𝐖',X:'𝐗',Y:'𝐘',Z:'𝐙'};

const bold = (s) => String(s).normalize('NFD').split('').map(c => BOLD_MAP[c] || c).join('').normalize('NFC');

const bar = (pct, len = 10) => {
  pct = Math.max(0, Math.min(100, Math.round(pct)));
  const f = Math.round(pct / 100 * len);
  return '▰'.repeat(f) + '▱'.repeat(len - f) + ' ' + pct + '%';
};
const loadBar = (pct) => {
  pct = Math.max(0, Math.min(100, pct));
  const f = Math.round(pct / 10);
  return '[' + '█'.repeat(f) + '░'.repeat(10 - f) + '] ' + pct + '%';
};
const fmtMoney = (v) => {
  const n = Number(v || 0);
  return 'R$ ' + n.toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
};

const SEP = '';
const SUBSEP = '';

function _plainBrand(s) {
  return String(s || '')
    .normalize('NFKD')
    .replace(/[*_`]/g, '')
    .replace(/[🩷💗💕]/g, '')
    .trim()
    .toUpperCase();
}

function _isGenericBrand(s) {
  const x = _plainBrand(s);
  return x === 'RAY MD' || x === 'RAYSSA MD' || x === 'RAYSSA';
}

function _cleanTitleLine(line) {
  let x = String(line || '').trim();
  x = x.replace(/^╭[━─═\s]*/u, '');
  x = x.replace(/[╮╯]\s*$/u, '');
  x = x.replace(/\s*[┣├][━─═]{3,}.*$/u, '');
  x = x.replace(/\s*[━─═]{6,}\s*$/u, '');
  return x.trim();
}

function _cleanBodyLine(line) {
  let x = String(line || '').trimEnd();
  let prev = null;
  // Remove quantas camadas de moldura existirem: "├› ├› texto".
  while (x !== prev) {
    prev = x;
    x = x.replace(/^\s*[│┃]\s?/u, '');
    x = x.replace(/^\s*[├┣╰]\s*(?:›|➜|◈)?\s*/u, '');
  }
  return x.trimEnd();
}

function _pureDecoration(line) {
  const x = String(line || '').trim();
  return !x || /^[╭╮╯╰│┃├┣━─═›\s]+$/u.test(x);
}

/**
 * Converte caixas antigas:
 * ╭━━━ título / ├› linha / ╰› ...
 * para:
 * TÍTULO
 * ━━━━━━━━━━━━━━
 *
 * linha
 *
 * Não reescreve frases; só remove molduras/prefixos visuais.
 */
function normalizeLegacyVisual(text) {
  if (text == null || typeof text === 'object') return text;
  const s = String(text);
  // Só normaliza molduras antigas. O símbolo ┃ faz parte do visual novo e deve ser preservado.
  if (!/╭(?:━{3,}|─{2,}|─「)|╰(?:━{3,}|─{2,})/u.test(s)) return s;

  const raw = s.split('\n');
  let title = null;
  const body = [];

  for (let i = 0; i < raw.length; i++) {
    const original = raw[i];
    const trimmed = original.trim();
    // Se uma caixa antiga estiver dentro de outra, tira só os prefixos externos
    // antes de identificar cabeçalho/rodapé/separador da caixa interna.
    const logical = _cleanBodyLine(trimmed).trim();

    // Cabeçalho de caixa.
    if (/^╭/u.test(logical)) {
      const t = _cleanTitleLine(logical);
      if (t && !_isGenericBrand(t)) {
        if (!title) title = t;
        else body.push(t);
      }
      continue;
    }

    // Rodapé antigo fixo / fechamento.
    if (/^╰/u.test(logical)) {
      const tail = _cleanBodyLine(logical)
        .replace(/^[━─═\s]+/u, '')
        .trim();
      if (tail && !_isGenericBrand(tail) && !/^(©\s*)?Muylouco Labs.*Rayssa MD/i.test(tail)) {
        body.push(tail);
      }
      continue;
    }

    // Separador de seção antigo.
    if (/^[┣├][━─═]{4,}/u.test(logical)) {
      const after = logical.replace(/^[┣├][━─═]+\s*/u, '').trim();
      if (after) body.push(after);
      else body.push(SUBSEP);
      continue;
    }

    if (/^[│┃]\s*$/u.test(logical) || _pureDecoration(logical)) {
      body.push('');
      continue;
    }

    body.push(_cleanBodyLine(logical));
  }

  // Remove marca "RAY/RAYSSA MD" que às vezes virou primeira linha do corpo.
  while (body.length && (_isGenericBrand(body[0]) || body[0] === '')) body.shift();

  // Colapsa vazios/separadores repetidos.
  const clean = [];
  for (const line of body) {
    const v = String(line ?? '').trimEnd();
    if (!v) {
      if (clean.length && clean[clean.length - 1] !== '') clean.push('');
      continue;
    }
    if (v === SUBSEP && clean[clean.length - 1] === SUBSEP) continue;
    clean.push(v);
  }
  while (clean.length && clean[clean.length - 1] === '') clean.pop();

  const parts = [];
  if (title) {
    parts.push(`𑁍༺ ${title} ༻𑁍`, '');
  }
  parts.push(...clean);

  return parts.join('\n').trim();
}

function frame(title, sections = [], footer = '') {
  const out = [];
  if (title) out.push(`𑁍༺ ${String(title)} ༻𑁍`, '');

  sections.forEach((sec, i) => {
    if (i > 0) out.push('');
    for (const line of sec || []) out.push(line == null ? '' : String(line));
  });

  const f = String(footer || '').trim();
  if (f && !_isGenericBrand(f)) out.push('', f);
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

const frameHeader = (emoji, title) => `𑁍༺ ${emoji} *${String(title).toUpperCase()}* ༻𑁍`;
const item = (cmd, desc) => `┃֪࣪𝆺᮫𝅥✧ ${cmd}${desc ? '  ' + desc : ''}`;
const cat = (emoji, title) => `𑁍 *${emoji} ${String(title).toUpperCase()}*`;
const sep = SUBSEP;
const closer = (txt) => {
  const t = String(txt || '').trim();
  return !t || _isGenericBrand(t) ? '' : t;
};


function normalizeCommonText(text) {
  let s = String(text || "");
  s = s.replace(/^\s*[🩷❌]\s*Use:\s*/i, "⚠️ Exemplo: ");
  s = s.replace(/^\s*🩷\s*use:\s*/i, "⚠️ Exemplo: ");
  s = s.replace(/(^|\n)Use:\s*/g, "$1Exemplo: ");
  s = s.replace(/(^|\n)Uso:\s*/g, "$1Exemplo: ");
  s = s.replace(/\n?_© Muylouco Labs[^\n]*Rayssa MD[^\n]*_?/gi, "");
  s = s.replace(/\n{3,}/g, "\n\n").trim();
  return s;
}
// wrapReply agora é um NORMALIZADOR, não uma moldura global.
// Texto simples permanece exatamente simples.
function wrapReply(text) {
  if (text == null) return text;
  if (typeof text === 'object') return text;
  const s = String(text);
  if (!s) return s;
  if (s.length <= 2 && !s.includes('\n')) return s;
  return normalizeCommonText(normalizeLegacyVisual(s));
}

export {
  bold, bar, loadBar, fmtMoney,
  frame, frameHeader, item, cat, sep, closer,
  wrapReply, normalizeLegacyVisual
};
