import { db } from "../banco/db.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — sistemas/agendagp.js  v3.0                \\
//   Agendamento de abertura/fechamento automático de grupo \\
//   ✦ Conflito: apenas 1 agendamento por grupo            \\
//   ✦ Seg,sex = só segunda e sexta                        \\
//   ✦ Seg-sex = segunda até sexta (intervalo)             \\
// ════════════════════════════════════════════════════════ \\



// ── Criar tabela ─────────────────────────────────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS agenda_gp (
    id        INTEGER PRIMARY KEY AUTOINCREMENT,
    group_jid TEXT    NOT NULL,
    tipo      TEXT    NOT NULL CHECK(tipo IN ('fechar','abrir')),
    dias      TEXT    NOT NULL,
    horario   TEXT    NOT NULL,
    ativo     INTEGER NOT NULL DEFAULT 1,
    criado_at INTEGER NOT NULL DEFAULT (unixepoch())
  );
  CREATE INDEX IF NOT EXISTS idx_agendagp_grp  ON agenda_gp(group_jid);
  CREATE INDEX IF NOT EXISTS idx_agendagp_hora ON agenda_gp(horario, ativo);
`);

const NOMES_DIA      = ["Dom","Seg","Ter","Qua","Qui","Sex","Sáb"];
const NOMES_DIA_FULL = ["Domingo","Segunda","Terça","Quarta","Quinta","Sexta","Sábado"];

const ALIAS_DIA = {
  dom:0, domingo:0, sun:0, sunday:0,
  seg:1, segunda:1, "segunda-feira":1, mon:1, monday:1,
  ter:2, terça:2, terca:2, "terça-feira":2, "terca-feira":2, tue:2, tuesday:2,
  qua:3, quarta:3, "quarta-feira":3, wed:3, wednesday:3,
  qui:4, quinta:4, "quinta-feira":4, thu:4, thursday:4,
  sex:5, sexta:5, "sexta-feira":5, fri:5, friday:5,
  sab:6, "sáb":6, sabado:6, sábado:6, sat:6, saturday:6,
};

// ── Parser de dias ────────────────────────────────────────
// IMPORTANTE: "seg,sex" = apenas segunda e sexta
//             "seg-sex" = segunda até sexta (range)
function parseDias(str) {
  if (!str) return null;
  const s = str.toLowerCase().trim();

  if (["todos","todo","all","*","diariamente"].includes(s)) return [0,1,2,3,4,5,6];
  if (["uteis","úteis","semana","seg-sex","segunda-sexta"].includes(s)) return [1,2,3,4,5];
  if (["fds","fim de semana","weekend","sab-dom","sáb-dom"].includes(s)) return [0,6];

  // Intervalo textual: "seg-sex", "ter-sab" (com hífen SEM espaços ou com — )
  const rangeMatch = s.match(/^([a-záéíóúçãõ]+)\s*[-–]\s*([a-záéíóúçãõ]+)$/);
  if (rangeMatch) {
    const ini = ALIAS_DIA[rangeMatch[1]];
    const fim = ALIAS_DIA[rangeMatch[2]];
    if (ini !== undefined && fim !== undefined) {
      const dias = [];
      let cur = ini;
      for (let i = 0; i <= 6; i++) {
        dias.push(cur % 7);
        if (cur % 7 === fim) break;
        cur++;
      }
      return dias.length ? [...new Set(dias)].sort((a,b)=>a-b) : null;
    }
  }

  // Lista: "seg, qui, sex" ou "seg qui sex" (vírgula ou espaço = dias específicos)
  const partes = s.split(/[\s,;/]+/).filter(Boolean);
  const dias = [];
  for (const p of partes) {
    const d = ALIAS_DIA[p];
    if (d === undefined) return null;
    dias.push(d);
  }
  return dias.length ? [...new Set(dias)].sort((a,b)=>a-b) : null;
}

function parseHorario(str) {
  if (!str) return null;
  const clean = str.trim();
  // "22:00" ou "22h00" ou "22h30"
  const m = clean.match(/^(\d{1,2})[h:H](\d{2})$/i);
  if (m) {
    const h = Number(m[1]), mi = Number(m[2]);
    if (h < 0 || h > 23 || mi < 0 || mi > 59) return null;
    return `${String(h).padStart(2,"0")}:${String(mi).padStart(2,"0")}`;
  }
  // "22h" ou "22H" (sem minutos)
  const m2 = clean.match(/^(\d{1,2})[hH]$/);
  if (m2) {
    const h = Number(m2[1]);
    if (h < 0 || h > 23) return null;
    return `${String(h).padStart(2,"0")}:00`;
  }
  // "2200" (4 dígitos)
  const m3 = clean.match(/^(\d{2})(\d{2})$/);
  if (m3) {
    const h = Number(m3[1]), mi = Number(m3[2]);
    if (h < 0 || h > 23 || mi < 0 || mi > 59) return null;
    return `${String(h).padStart(2,"0")}:${String(mi).padStart(2,"0")}`;
  }
  return null;
}

// Parseia linha livre: "seg-sex 23:00, sab 00:00"
function parseLinhaPersonalizada(linha) {
  if (!linha) return null;
  const partes = linha.split(",").map(p => p.trim()).filter(Boolean);
  const resultado = [];
  for (const parte of partes) {
    const mHora = parte.match(/(\d{1,2}[hH:]?\d{0,2})\s*$/i);
    if (!mHora) return null;
    const horario = parseHorario(mHora[1]);
    if (!horario) return null;
    const diasStr = parte.slice(0, parte.lastIndexOf(mHora[1])).trim();
    const dias = parseDias(diasStr);
    if (!dias) return null;
    resultado.push({ dias, horario });
  }
  return resultado.length ? resultado : null;
}

// ── Formatar dias para exibição ───────────────────────────
function formatarDias(diasArr) {
  if (!diasArr || !diasArr.length) return "—";
  const sorted = [...diasArr].sort((a,b)=>a-b);
  if (sorted.length === 7) return "Todo dia";
  if (JSON.stringify(sorted) === JSON.stringify([1,2,3,4,5])) return "Seg–Sex";
  if (JSON.stringify(sorted) === JSON.stringify([0,6]))        return "Sáb–Dom";
  return sorted.map(d => NOMES_DIA[d]).join(", ");
}

// ── CRUD ─────────────────────────────────────────────────
const _add  = db.prepare(`INSERT INTO agenda_gp (group_jid, tipo, dias, horario) VALUES (?, ?, ?, ?)`);
const _del  = db.prepare(`DELETE FROM agenda_gp WHERE group_jid = ? AND tipo = ?`);
const _list = db.prepare(`SELECT * FROM agenda_gp WHERE group_jid = ? AND ativo = 1 ORDER BY tipo, horario`);

function setAgenda(groupJid, tipo, entradas) {
  db.transaction(() => {
    _del.run(groupJid, tipo);
    for (const e of entradas) {
      _add.run(groupJid, tipo, JSON.stringify(e.dias), e.horario);
    }
  })();
}

function delAgenda(groupJid, tipo) {
  if (tipo) _del.run(groupJid, tipo);
  else db.prepare(`DELETE FROM agenda_gp WHERE group_jid = ?`).run(groupJid);
}

function getAgenda(groupJid) {
  return _list.all(groupJid).map(r => ({ ...r, dias: JSON.parse(r.dias) }));
}

// ── Verificar conflito de dias ────────────────────────────
// Retorna true se as entradas novas NÃO conflitam com agendamentos do grupo
// Regra: só pode existir 1 agendamento por tipo (já tratado com replace)
// MAS: dias não podem colidir entre si no mesmo tipo
function verificarConflitoDias(diasNovas) {
  // Verifica se há overlap entre as entradas novas
  const todosOsDias = [];
  for (const entrada of diasNovas) {
    for (const d of entrada.dias) {
      if (todosOsDias.includes(d)) return true; // conflito interno
      todosOsDias.push(d);
    }
  }
  return false;
}

// ── Tick do scheduler ────────────────────────────────────
function getAgendamentosDoMinuto(hora, minuto, dow) {
  const horario = `${String(hora).padStart(2,"0")}:${String(minuto).padStart(2,"0")}`;
  const rows = db.prepare(`
    SELECT group_jid, tipo, dias FROM agenda_gp WHERE ativo = 1 AND horario = ?
  `).all(horario);

  const fechar = [], abrir = [];
  for (const r of rows) {
    const dias = JSON.parse(r.dias);
    if (!dias.includes(dow)) continue;
    if (r.tipo === "fechar") fechar.push(r.group_jid);
    else abrir.push(r.group_jid);
  }
  return { fechar, abrir };
}

// ── Texto formatado da agenda ─────────────────────────────
function formatarAgendaGrupo(groupJid) {
  const rows = getAgenda(groupJid);
  const fechamentos = rows.filter(r => r.tipo === "fechar");
  const aberturas   = rows.filter(r => r.tipo === "abrir");
  if (!fechamentos.length && !aberturas.length) return null;

  const linhas = ["╭━━━ 📅 *AGENDA DO GRUPO*"];
  if (fechamentos.length) {
    linhas.push("├━━ 🔒 Fechamento automático:");
    for (const r of fechamentos) linhas.push(`├› ${formatarDias(r.dias)} → *${r.horario}*`);
  }
  if (aberturas.length) {
    linhas.push("├━━ 🔓 Abertura automática:");
    for (const r of aberturas) linhas.push(`├› ${formatarDias(r.dias)} → *${r.horario}*`);
  }
  linhas.push("╰━━━━━━━━━━━━━━");
  return linhas.join("\n");
}

export { parseDias, parseHorario, parseLinhaPersonalizada, formatarDias, verificarConflitoDias, NOMES_DIA, NOMES_DIA_FULL, setAgenda, delAgenda, getAgenda, getAgendamentosDoMinuto, formatarAgendaGrupo };
