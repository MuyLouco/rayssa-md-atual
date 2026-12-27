import { randomBytes, createHmac } from 'node:crypto';
import { createRequire } from 'node:module';
import { db } from '../banco/db.js';
import { getSocket } from '../nucleo/conexao/estado.js';

const require = createRequire(import.meta.url);
let sharp = null;
try { sharp = require('sharp'); } catch {}

const BASE_URL = () => String(process.env.PUBLIC_SITE_URL || 'https://rayssamd.shop').trim().replace(/\/$/, '');
const MAX_MESSAGE = 520;

try {
  db.exec(`
    CREATE TABLE IF NOT EXISTS ngl_sessions (
      token TEXT PRIMARY KEY,
      group_jid TEXT NOT NULL,
      group_name TEXT,
      active INTEGER NOT NULL DEFAULT 1,
      created_at INTEGER NOT NULL,
      ended_at INTEGER,
      pin_id TEXT,
      total_sent INTEGER NOT NULL DEFAULT 0
    );
    CREATE INDEX IF NOT EXISTS idx_ngl_group_active ON ngl_sessions(group_jid, active);
  `);
} catch {}

const qActiveByGroup = db.prepare('SELECT * FROM ngl_sessions WHERE group_jid=? AND active=1 ORDER BY created_at DESC LIMIT 1');
const qByToken = db.prepare('SELECT * FROM ngl_sessions WHERE token=? LIMIT 1');
const qInsert = db.prepare('INSERT INTO ngl_sessions(token,group_jid,group_name,active,created_at) VALUES(?,?,?,1,?)');
const qSetPin = db.prepare('UPDATE ngl_sessions SET pin_id=? WHERE token=?');
const qEnd = db.prepare('UPDATE ngl_sessions SET active=0, ended_at=? WHERE token=?');
const qBump = db.prepare('UPDATE ngl_sessions SET total_sent=total_sent+1 WHERE token=?');

const qUserName = db.prepare("SELECT name FROM users WHERE id=? OR phone=? ORDER BY created_at DESC LIMIT 1");
let qIaPerfilName = null, qIaLogName = null, qNofapName = null;
try { qIaPerfilName = db.prepare("SELECT nome FROM ia_perfis WHERE number=? AND nome IS NOT NULL AND TRIM(nome)<>'' ORDER BY ultimo_ts DESC LIMIT 1"); } catch {}
try { qIaLogName = db.prepare("SELECT autor_nome AS nome FROM ia_grupo_log WHERE autor_number=? AND autor_nome IS NOT NULL AND TRIM(autor_nome)<>'' ORDER BY ts DESC LIMIT 1"); } catch {}
try { qNofapName = db.prepare("SELECT nome FROM nofap_setembro_2026 WHERE number=? AND nome IS NOT NULL AND TRIM(nome)<>'' ORDER BY updated_at DESC LIMIT 1"); } catch {}

function esc(s='') { return String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
function tokenNovo() { return randomBytes(18).toString('base64url'); }
function rawUser(jid='') { return String(jid || '').split('@')[0].split(':')[0]; }
function digitsFromJid(jid='') { return rawUser(jid).replace(/\D/g,''); }

// Limpa apenas apresentação. O JID real nunca é alterado.
function simplificarNome(value) {
  let s = String(value || '').normalize('NFKC').replace(/[\u200B-\u200D\uFEFF]/g, '').trim();
  if (!s) return null;
  // Convenção comum em nomes decorados: ΔDM = ADM.
  s = s.replace(/(^|[\s._'’\-])Δ(?=DM\b)/giu, '$1A');
  s = s.replace(/[『』「」【】〖〗〔〕〈〉《》꧁꧂༒☬♛♚♕♔]/gu, ' ');
  s = s.replace(/[•·|/\\]+/g, ' ');
  // Remove pictogramas decorativos, mas mantém letras/números/acentos/apóstrofos/hífens.
  try { s = s.replace(/\p{Extended_Pictographic}/gu, ' '); } catch {}
  s = s.replace(/[_~*`^]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (!s) return null;
  return s.slice(0, 42);
}
function nomeValido(v, num='') {
  const original = typeof v === 'string' ? v.trim() : '';
  if (!original) return null;
  const digits = original.replace(/\D/g,'');
  if (digits && num && digits === num) return null;
  if (/^\+?\d{8,20}$/.test(original.replace(/\s/g,'')) || /@(s\.whatsapp\.net|lid)$/i.test(original)) return null;
  return simplificarNome(original);
}
async function participantIdentity(conn, p) {
  const ids = [p?.id, p?.phoneNumber, p?.lid].filter(Boolean).map(String);
  const groupJid = p?.id && String(p.id).includes('@') ? String(p.id).replace(/:\d+(?=@)/, '') : null;
  let pnJid = ids.find(x => /@s\.whatsapp\.net$/i.test(x)) || null;
  const lidJid = ids.find(x => /@(?:hosted\.)?lid$/i.test(x)) || null;
  if (!pnJid && lidJid) {
    try { pnJid = await conn?.signalRepository?.lidMapping?.getPNForLID?.(lidJid) || null; } catch {}
  }
  if (pnJid) pnJid = `${rawUser(pnJid)}@s.whatsapp.net`;
  const num = digitsFromJid(pnJid || ids.find(x => !/@lid$/i.test(x)) || '');
  // Em grupos novos o identificador canônico pode ser @lid. Mantemos o ID exato
  // do metadata e também o PN quando existir; no envio usamos ambos para a
  // menção sobreviver às duas formas de identificação do WhatsApp/Baileys.
  const canonicalJid = groupJid || pnJid || lidJid || ids[0] || null;
  const mentionJids = [...new Set([canonicalJid, pnJid, lidJid].filter(Boolean))];
  return { ids: [...new Set([...ids, pnJid].filter(Boolean))], pnJid, lidJid, num, canonicalJid, mentionJids };
}
async function nomeMembro(conn, p, ident) {
  const num = ident.num;
  const contatos = ident.ids.map(jid => conn?.contacts?.[jid]).filter(Boolean);
  const candidatos = [
    p?.name,p?.notify,p?.verifiedName,p?.pushName,p?.displayName,p?.shortName,p?.vname,
    ...contatos.flatMap(c => [c?.name,c?.notify,c?.verifiedName,c?.pushName,c?.displayName,c?.shortName])
  ];
  try { const r=qUserName.get(num,num); candidatos.push(r?.name); } catch {}
  try { candidatos.push(qIaPerfilName?.get(num)?.nome); } catch {}
  try { candidatos.push(qIaLogName?.get(num)?.nome); } catch {}
  try { candidatos.push(qNofapName?.get(num)?.nome); } catch {}
  for (const c of candidatos) { const nome=nomeValido(c,num); if (nome) return nome; }
  // Nunca expõe telefone completo no site.
  return num ? `Participante ${num.slice(-4)}` : 'Participante';
}
function memberToken(sessionToken, jid) {
  return createHmac('sha256', String(sessionToken)).update(String(jid || '')).digest('base64url').slice(0, 30);
}
async function membrosDaSessao(conn, row, meta) {
  const out=[]; const seen=new Set();
  for (const p of (meta?.participants || [])) {
    const ident=await participantIdentity(conn,p);
    if (!ident.canonicalJid) continue;
    const dedupe=ident.pnJid || ident.canonicalJid;
    if (seen.has(dedupe)) continue;
    seen.add(dedupe);
    out.push({
      token: memberToken(row.token, ident.canonicalJid),
      name: await nomeMembro(conn,p,ident),
      _jid: ident.canonicalJid,
      _mentionJids: ident.mentionJids,
      _participant: p,
      _ident: ident,
    });
  }
  return out;
}

export function getActiveNglByGroup(groupJid) { return qActiveByGroup.get(String(groupJid || '')) || null; }
export function getNglByToken(token) { return qByToken.get(String(token || '')) || null; }
export function nglPublicUrl(token) { const base = BASE_URL(); return base ? `${base}/ngl/${encodeURIComponent(token)}` : ''; }

export async function startNgl(groupJid, groupName='Grupo') {
  const old = getActiveNglByGroup(groupJid);
  if (old) return { row: old, created: false, url: nglPublicUrl(old.token) };
  const token = tokenNovo();
  qInsert.run(token, String(groupJid), String(groupName || 'Grupo').slice(0,120), Date.now());
  const row = getNglByToken(token);
  return { row, created: true, url: nglPublicUrl(token) };
}

export function setNglPin(token, pinId) { qSetPin.run(String(pinId || ''), String(token)); }
export function endNgl(token) { qEnd.run(Date.now(), String(token)); return getNglByToken(token); }

export async function getNglPublicSession(token) {
  const row = getNglByToken(token);
  if (!row || !row.active) throw new Error('Este NGL não está mais ativo.');
  const conn = getSocket();
  if (!conn) throw new Error('Rayssa está offline.');
  const meta = await conn.groupMetadata(row.group_jid);
  const resolved = await membrosDaSessao(conn, row, meta);
  const members = resolved.map(({token,name}) => ({token,name})).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR'));
  return { groupName: String(meta?.subject || row.group_name || 'Grupo'), members, totalSent: Number(row.total_sent || 0), maxMessage: MAX_MESSAGE };
}

function wrapLines(text, max=36) {
  const words=String(text || '').trim().split(/\s+/).filter(Boolean); const lines=[]; let line='';
  for (const word0 of words) {
    const chunks=[]; let word=word0;
    while(word.length>max){chunks.push(word.slice(0,max));word=word.slice(max)} if(word)chunks.push(word);
    for(const w of chunks){const next=line?`${line} ${w}`:w;if(next.length>max&&line){lines.push(line);line=w}else line=next;}
  }
  if(line) lines.push(line); return lines.slice(0,10);
}
function cardLayout(message) {
  const len=String(message||'').length;
  let font=48,max=31;
  if(len>90){font=43;max=35} if(len>170){font=37;max=40} if(len>280){font=32;max=46} if(len>400){font=27;max=52}
  const lines=wrapLines(message,max), lineH=Math.round(font*1.27), blockH=lines.length*lineH;
  return {font,lineH,lines,startY:455-Math.round(blockH/2)+Math.round(font*.8)};
}
function isEmojiCluster(cluster='') {
  try {
    return /\p{Extended_Pictographic}|\p{Regional_Indicator}|[0-9#*]\uFE0F?\u20E3/u.test(cluster);
  } catch {
    return /[\u{1F000}-\u{1FAFF}\u2600-\u27BF]/u.test(cluster);
  }
}
function emojiCodepoint(cluster='') {
  return [...String(cluster)]
    .map(ch => ch.codePointAt(0))
    .filter(cp => cp !== 0xFE0F)
    .map(cp => cp.toString(16))
    .join('-');
}
const emojiCache = new Map();
async function emojiPng(cluster) {
  const code = emojiCodepoint(cluster);
  if (!code) return null;
  if (emojiCache.has(code)) return emojiCache.get(code);
  const promise = (async()=>{
    try {
      const url = `https://cdn.jsdelivr.net/gh/twitter/twemoji@latest/assets/72x72/${code}.png`;
      const r = await fetch(url, { headers: { 'user-agent': 'Rayssa-NGL/1.7' } });
      if (!r.ok) return null;
      return Buffer.from(await r.arrayBuffer());
    } catch { return null; }
  })();
  emojiCache.set(code, promise);
  return promise;
}
function graphemes(value='') {
  try {
    return [...new Intl.Segmenter('pt-BR',{granularity:'grapheme'}).segment(String(value))].map(x=>x.segment);
  } catch { return [...String(value)]; }
}
function splitEmojiRuns(line='') {
  const out=[]; let buf='';
  for (const g of graphemes(line)) {
    if (isEmojiCluster(g)) {
      if (buf) { out.push({type:'text',value:buf}); buf=''; }
      out.push({type:'emoji',value:g});
    } else buf += g;
  }
  if (buf) out.push({type:'text',value:buf});
  return out;
}
function estimateTextWidth(text, font) {
  // Aproximação boa para DejaVu Sans Bold; serve só para posicionar emoji.
  return [...String(text)].reduce((w,ch)=>w + (ch===' ' ? font*.31 : /[MW@]/.test(ch) ? font*.78 : /[ilI1.,'`]/.test(ch) ? font*.28 : font*.56),0);
}

async function makeCard(message) {
  if (!sharp) throw new Error('O módulo sharp não está disponível para gerar o card NGL.');
  const {font,lineH,lines,startY}=cardLayout(message);

  // O texto continua sendo renderizado normalmente. Emojis são retirados do SVG
  // e desenhados como PNG colorido (Twemoji), evitando bolotas/glifos pretos.
  const lineModels=[];
  for (let i=0;i<lines.length;i++) {
    const runs=splitEmojiRuns(lines[i]);
    const emojiSize=Math.round(font*1.03);
    let width=0;
    for (const run of runs) width += run.type==='emoji' ? emojiSize : estimateTextWidth(run.value,font);
    lineModels.push({runs,emojiSize,width,y:startY+i*lineH});
  }

  let textNodes='';
  const composites=[];
  for (const line of lineModels) {
    let x=540-line.width/2;
    for (const run of line.runs) {
      if (run.type==='text') {
        const w=estimateTextWidth(run.value,font);
        textNodes += `<text x="${x.toFixed(1)}" y="${line.y}" class="msg">${esc(run.value)}</text>`;
        x += w;
      } else {
        const png=await emojiPng(run.value);
        if (png) {
          composites.push({
            input: await sharp(png).resize(line.emojiSize,line.emojiSize,{fit:'contain'}).png().toBuffer(),
            left: Math.round(x),
            top: Math.round(line.y-font*.86)
          });
        } else {
          // Se o CDN não conhecer um emoji muito novo, preserva o caractere em texto.
          textNodes += `<text x="${x.toFixed(1)}" y="${line.y}" class="msg">${esc(run.value)}</text>`;
        }
        x += line.emojiSize;
      }
    }
  }

  const svg=`<svg width="1080" height="760" xmlns="http://www.w3.org/2000/svg">
  <defs>
   <linearGradient id="ngl" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#ff2a8b"/><stop offset=".52" stop-color="#ff455f"/><stop offset="1" stop-color="#ff8a1f"/></linearGradient>
   <filter id="shadow" x="-30%" y="-30%" width="160%" height="180%"><feDropShadow dx="0" dy="18" stdDeviation="22" flood-color="#3b1830" flood-opacity=".20"/></filter>
  </defs>
  <rect width="1080" height="760" fill="#f6f4f5"/>
  <g filter="url(#shadow)">
    <rect x="90" y="75" width="900" height="570" rx="58" fill="#fff"/>
    <path d="M148 75h784a58 58 0 0 1 58 58v190H90V133a58 58 0 0 1 58-58z" fill="url(#ngl)"/>
  </g>
  <g opacity=".10" fill="none" stroke="#fff" stroke-width="7">
    <circle cx="175" cy="160" r="42"/><circle cx="900" cy="145" r="55"/><circle cx="805" cy="260" r="30"/>
    <path d="M240 265c35-42 70-42 105 0M690 142c24 26 48 26 72 0"/>
  </g>
  <text x="540" y="168" text-anchor="middle" fill="#fff" font-family="DejaVu Sans,Arial,sans-serif" font-weight="800" font-size="46">send me anonymous</text>
  <text x="540" y="224" text-anchor="middle" fill="#fff" font-family="DejaVu Sans,Arial,sans-serif" font-weight="800" font-size="46">messages!</text>
  <style>.msg{fill:#101010;font-family:'DejaVu Sans',Arial,sans-serif;font-weight:700;font-size:${font}px}</style>
  ${textNodes}
  <text x="540" y="610" text-anchor="middle" fill="#b4adb1" font-family="DejaVu Sans,Arial,sans-serif" font-weight="600" font-size="18">RAYSSA NGL</text>
  <text x="540" y="704" text-anchor="middle" fill="#9c9699" font-family="DejaVu Sans,Arial,sans-serif" font-size="18">mensagem anônima</text>
  </svg>`;
  let image=sharp(Buffer.from(svg));
  if (composites.length) image=image.composite(composites);
  return image.png().toBuffer();
}

const recentGroupSends = new Map();
function groupBurstGuard(groupJid) {
  const now=Date.now(), last=recentGroupSends.get(groupJid)||0;
  if(now-last<1200) throw new Error('Muitas mensagens ao mesmo tempo. Aguarde um instante.');
  recentGroupSends.set(groupJid,now);
}

export async function submitNgl(token, message, mentionTokens=[]) {
  const row=getNglByToken(token); if(!row||!row.active) throw new Error('Este NGL foi encerrado.');
  const text=String(message||'').trim(); if(!text) throw new Error('Digite uma mensagem.');
  if(text.length>MAX_MESSAGE) throw new Error(`Mensagem muito longa. Máximo: ${MAX_MESSAGE} caracteres.`);
  const conn=getSocket(); if(!conn) throw new Error('Rayssa está offline.');
  const meta=await conn.groupMetadata(row.group_jid);
  const resolved=await membrosDaSessao(conn,row,meta);
  const allowed=new Map(resolved.map(x=>[x.token,x]));
  const mentions=[]; const nativeTags=[];
  for(const tok of [...new Set((mentionTokens||[]).map(String))].slice(0,8)){
    const m=allowed.get(tok); if(!m)continue;

    // IMPORTANTE: volta ao formato que o WhatsApp realmente reconheceu nos testes:
    // @numero visível no payload + o mesmo PN JID em `mentions`. O próprio WhatsApp
    // troca isso pelo nome salvo/visível do contato na interface, gerando a @ nativa.
    const pn = m?._ident?.pnJid || null;
    if (pn) {
      const num = rawUser(pn).replace(/\D/g,'');
      if (num) {
        mentions.push(`${num}@s.whatsapp.net`);
        nativeTags.push(`@${num}`);
        continue;
      }
    }

    // Fallback para grupos/participantes que ainda vierem apenas como LID.
    const jid = m?._jid || null;
    if (jid) {
      mentions.push(String(jid));
      nativeTags.push(`@${rawUser(jid)}`);
    }
  }
  const uniqueMentions=[...new Set(mentions.filter(Boolean))];
  groupBurstGuard(row.group_jid);
  const card=await makeCard(text);
  const caption=nativeTags.length?`👀 ${nativeTags.join('  ')}`:'👀 Mensagem anônima';
  await conn.sendMessage(row.group_jid,{image:card,caption,mentions:uniqueMentions});
  qBump.run(String(token)); return {ok:true};
}
