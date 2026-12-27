import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import {
  listarBugs,
  listarSugestoes,
  getEstatisticas,
  estrelas as estrelasFmt,
  barrinha,
} from "../../banco/feedback.js";
import { botoesAtivos, enviarBottomSheet } from "../../ajudantes/botoes.js";
import { modoTexto } from "../../ajudantes/sessao_escolha.js";
import { gruposAtivos as aniverGrupos, todosAniversarios, listarTestesAniversario, agendarTesteAniversario, limparTestesAniversario } from "../../sistemas/aniversario.js";
import { executarAniversarios, restaurarTemasAniversario } from "../../sistemas/scheduler.js";
import { isAntispamAtivo, setAntispamAtivo, getGeralSeg, setGeralSeg, getIndivSeg, setIndivSeg, getLimitesAntispam } from "../../sistemas/antispam.js";
import { getEstadoIA, setIAGlobal, setIASoDono, setIAGrupo } from "../../ajudantes/rayssa_ia.js";

function painelIA(pref = "!") {
  const st = getEstadoIA();
  const overrides = Object.entries(st.grupos || {});
  const linhas = [
    `╭━━━ 🧠 𝐑𝐀𝐘𝐒𝐒𝐀 𝐈𝐀`,
    `├›`,
    `├› Global:   *${st.global ? "ATIVADA ✅" : "DESATIVADA ❌"}*`,
    `├› Só dono:  *${st.soDono ? "SIM 👑" : "não"}*`,
    `├› Grupos c/ override: *${overrides.length}*`,
    `┣━━━━━━━━━━━━━━`,
    `├› *Comandos:*`,
    `├› ${pref}rayssaia 1|0     _— liga/desliga global (até pra dono)_`,
    `├› ${pref}rayssagp 1|0     _— liga/desliga só no grupo atual_`,
    `├› ${pref}rayssaiadono 1|0 _— IA exclusiva do dono_`,
    `├›`,
    `├› *Atalhos deste painel:*`,
    `├› ${pref}paineldono ia 1|0`,
    `├› ${pref}paineldono ia dono 1|0`,
    `├› ${pref}paineldono ia grupo 1|0|reset`,
  ];
  if (overrides.length) {
    linhas.push(`┣━━━ 🎯 𝐎𝐕𝐄𝐑𝐑𝐈𝐃𝐄𝐒`);
    overrides.slice(0, 15).forEach(([jid, v]) =>
      linhas.push(`├› ${v ? "✅" : "❌"} ${jid}`)
    );
  }
  linhas.push(`╰› 🩷 Rayssa MD`);
  return linhas.join("\n");
}

async function executarPainelIA(ctx, subArgs) {
  const p = ctx.prefixoUsado || ctx.prefixo || "!";
  const acao = String(subArgs[0] || "menu").toLowerCase();
  const val  = String(subArgs[1] || "").toLowerCase();

  if (["menu", "status", "info", ""].includes(acao)) return ctx.reply(painelIA(p));

  if (["on", "1", "ativar", "ligar"].includes(acao)) {
    setIAGlobal(true);
    return ctx.reply(__rmd_wrap(`🧠 IA *ATIVADA* globalmente.\n\n${painelIA(p)}`));
  }
  if (["off", "0", "desativar", "desligar"].includes(acao)) {
    setIAGlobal(false);
    return ctx.reply(__rmd_wrap(`🧠 IA *DESATIVADA* globalmente (até pra dono).\n\n${painelIA(p)}`));
  }

  if (["dono", "sodono", "onlydono"].includes(acao)) {
    const on = ["on", "1", "ativar", "ligar", "sim"].includes(val);
    setIASoDono(on);
    return ctx.reply(__rmd_wrap(
      on
        ? `🧠 IA agora é *exclusiva do dono*.\n\n${painelIA(p)}`
        : `🧠 IA liberada pra *todos* de novo.\n\n${painelIA(p)}`
    ));
  }

  if (["grupo", "gp"].includes(acao)) {
    if (!ctx.eGrupo) return ctx.reply(__rmd_wrap("🩷 Use isso *dentro de um grupo*."));
    if (["reset", "auto", "limpar"].includes(val)) {
      setIAGrupo(ctx.jid, null);
      return ctx.reply(__rmd_wrap(`🧠 IA desse grupo *segue o geral* agora.\n\n${painelIA(p)}`));
    }
    const on = ["on", "1", "ativar", "ligar"].includes(val);
    setIAGrupo(ctx.jid, on);
    return ctx.reply(__rmd_wrap(
      on
        ? `🧠 IA *ATIVADA* nesse grupo.\n\n${painelIA(p)}`
        : `🧠 IA *DESATIVADA* nesse grupo.\n\n${painelIA(p)}`
    ));
  }

  return ctx.reply(painelIA(p));
}

/**
 * ══════════════════════════════════════════════════════
 *  RAYSSA MD — comandos/dono/paineldono.js
 *
 *  !paineldono
 *  Painel interativo (single_select) com:
 *    • lista de bugs
 *    • lista de avaliações (estrelas)
 *    • lista de sugestões
 *  Acesso restrito ao dono.
 * ══════════════════════════════════════════════════════
 */

const SEP = `┣━━━━━━━━━━━━━━`;

function fmtData(ts) {
  if (!ts) return '—';
  try {
    return new Date(ts).toLocaleString('pt-BR', {
      day: '2-digit', month: '2-digit', year: '2-digit',
      hour: '2-digit', minute: '2-digit',
    });
  } catch { return '—'; }
}

function painelBugs() {
  const linhas = [`╭━━━ 🐛 𝐁𝐔𝐆𝐒 𝐑𝐄𝐏𝐎𝐑𝐓𝐀𝐃𝐎𝐒`];
  const lista = listarBugs(50);
  if (!lista.length) {
    linhas.push(`├› _Nenhum bug reportado ainda._`);
  } else {
    linhas.push(`├› Total: *${lista.length}*`);
    linhas.push(`├›`);
    lista.forEach((b, i) => {
      linhas.push(`├› *${i + 1}.* ${b.nome || 'Anônimo'}`);
      linhas.push(`├›    📞 wa.me/${b.numero || '—'}`);
      linhas.push(`├›    🕒 ${fmtData(b.ts)} • ${b.local || '—'}`);
      linhas.push(`├›    🐛 ${b.texto}`);
      linhas.push(`├›`);
    });
  }
  linhas.push(`╰› 🩷 Rayssa MD`);
  return linhas.join('\n');
}

function painelAvaliacoes() {
  const s = getEstatisticas();
  const total = s.total || 0;
  // Média ponderada (0–5)
  const soma = (s[1] * 1) + (s[2] * 2) + (s[3] * 3) + (s[4] * 4) + (s[5] * 5);
  const media = total ? (soma / total) : 0;
  const round = Math.round(media);

  const linhas = [
    `╭━━━ ⭐ 𝐀𝐕𝐀𝐋𝐈𝐀𝐂̧𝐎̃𝐄𝐒 𝐃𝐀 𝐑𝐀𝐘𝐒𝐒𝐀`,
    `├›`,
    `├› ${estrelasFmt(round)}  *${media.toFixed(2)} / 5*`,
    `├› Baseado em *${total}* avaliação${total !== 1 ? 'ões' : ''}`,
    `├›`,
    `├› *Distribuição:*`,
  ];
  for (let n = 5; n >= 1; n--) {
    const qtd = s[n] || 0;
    linhas.push(`├› ${n}★  ${barrinha(qtd, total)}  (${qtd})`);
  }
  linhas.push(`╰› 🩷 Rayssa MD`);
  return linhas.join('\n');
}


function partsSP(d = new Date()) {
  const f = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo", hour12: false,
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit",
  });
  const o = {};
  for (const p of f.formatToParts(d)) if (p.type !== "literal") o[p.type] = p.value;
  if (o.hour === "24") o.hour = "00";
  return o;
}
function ymdSP(d = new Date()) {
  const p = partsSP(d);
  return `${p.year}-${p.month}-${p.day}`;
}
function parseDuracao(txt) {
  const raw = String(txt || "").trim().toLowerCase();
  if (!raw) return null;
  const m = raw.match(/^(\d+)\s*(s|seg|segundos?|m|min|minutos?|h|hr|horas?)$/i);
  if (!m) return null;
  const n = Number(m[1]);
  const u = m[2][0];
  if (!Number.isFinite(n) || n < 0) return null;
  return n * (u === "h" ? 3600_000 : u === "m" ? 60_000 : 1000);
}
function parseHoraHoje(txt) {
  const m = String(txt || "").trim().match(/^(\d{1,2}):(\d{2})(?::(\d{2}))?$/);
  if (!m) return null;
  const h = Number(m[1]), min = Number(m[2]), sec = Number(m[3] || 0);
  if (h > 23 || min > 59 || sec > 59) return null;
  const now = new Date();
  const sp = partsSP(now);
  const due = new Date(`${sp.year}-${sp.month}-${sp.day}T${String(h).padStart(2,"0")}:${String(min).padStart(2,"0")}:${String(sec).padStart(2,"0")}-03:00`).getTime();
  if (due.getTime() <= now.getTime()) due.setDate(due.getDate() + 1);
  return due.getTime();
}
function fmtQuando(ts) {
  try { return new Date(ts).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }); }
  catch { return "—"; }
}
function painelAniversario(p = "!") {
  const grupos = aniverGrupos();
  const anivers = todosAniversarios();
  const testes = listarTestesAniversario();
  const linhas = [
    `╭━━━ 🎂 𝐏𝐀𝐈𝐍𝐄𝐋 𝐀𝐍𝐈𝐕𝐄𝐑𝐒𝐀́𝐑𝐈𝐎`,
    `├› 📊 aniversários globais: *${anivers.length}*`,
    `├› 👥 grupos ativos: *${grupos.length}*`,
    `├› 🧪 testes agendados: *${testes.length}*`,
    `├› 🕒 hoje SP: *${ymdSP()}*`,
    `┣━━━━━━━━━━━━━━`,
    `├› *Testar agora:*`,
    `├› ${p}paineldono niver testar`,
    `├› ${p}paineldono niver testar YYYY-MM-DD`,
    `├›`,
    `├› *Agendar início/teste:*`,
    `├› ${p}paineldono niver start 30s`,
    `├› ${p}paineldono niver start 10m`,
    `├› ${p}paineldono niver start 14:30`,
    `├›`,
    `├› *Agendar final/restauro:*`,
    `├› ${p}paineldono niver end 1h`,
    `├› ${p}paineldono niver end 23:55`,
    `├›`,
    `├› *Dados:*`,
    `├› ${p}paineldono niver jobs`,
    `├› ${p}paineldono niver limpar`,
  ];
  if (testes.length) {
    linhas.push(`┣━━━ 🧪 𝐏𝐑𝐎́𝐗𝐈𝐌𝐎𝐒 𝐓𝐄𝐒𝐓𝐄𝐒`);
    testes.slice(0, 10).forEach(j => linhas.push(`├› #${j.id} ${j.tipo} • ${fmtQuando(j.due_at)} • ${j.group_jid}`));
  }
  linhas.push(`╰› 🩷 Rayssa MD`);
  return linhas.join("\n");
}
async function executarPainelAniversario(ctx, subArgs) {
  const acao = String(subArgs[0] || "menu").toLowerCase();
  const p = ctx.prefixoUsado || ctx.prefixo || "!";
  const jid = ctx.eGrupo ? ctx.jid : (subArgs.find(a => String(a).endsWith("@g.us")) || null);
  const ymdArg = subArgs.find(a => /^\d{4}-\d{2}-\d{2}$/.test(String(a))) || ymdSP();

  if (["menu", "status", "dados", "info"].includes(acao)) return ctx.reply(painelAniversario(p));
  if (["jobs", "agendados", "lista"].includes(acao)) return ctx.reply(painelAniversario(p));
  if (["limpar", "clear"].includes(acao)) {
    const n = limparTestesAniversario();
    return ctx.reply(__rmd_wrap(`🎂 Testes de aniversário removidos: *${n}*.`));
  }

  if (["testar", "agora", "startnow"].includes(acao)) {
    const alvo = jid || ctx.jid;
    if (!alvo?.endsWith("@g.us")) return ctx.reply(__rmd_wrap("🩷 Use em um grupo ou informe o groupJid."));
    const [, mm, dd] = ymdArg.split("-").map(Number);
    const r = await executarAniversarios(ctx.conn, { ymd: ymdArg, dia: dd, mes: mm, gruposAlvo: [alvo], modoTeste: true });
    return ctx.reply(__rmd_wrap(`🎂 Teste executado. Grupos: *${r.grupos}* • aniversariantes: *${r.aniversariantes}*.`));
  }

  if (["endnow", "restaurar", "fimagora"].includes(acao)) {
    const alvo = jid || ctx.jid;
    if (!alvo?.endsWith("@g.us")) return ctx.reply(__rmd_wrap("🩷 Use em um grupo ou informe o groupJid."));
    const n = await restaurarTemasAniversario(ctx.conn, ymdSP(), [alvo]);
    return ctx.reply(__rmd_wrap(`🎂 Restauro executado em *${n}* grupo(s).`));
  }

  if (["start", "iniciar", "agendar", "hora"].includes(acao) || ["end", "fim", "terminar"].includes(acao)) {
    const tipo = ["end", "fim", "terminar"].includes(acao) ? "end" : "start";
    const alvo = jid || ctx.jid;
    if (!alvo?.endsWith("@g.us")) return ctx.reply(__rmd_wrap("🩷 Use em um grupo ou informe o groupJid."));
    const quandoRaw = subArgs[1] && !String(subArgs[1]).endsWith("@g.us") ? subArgs[1] : subArgs[2];
    const due = parseDuracao(quandoRaw) != null ? Date.now() + parseDuracao(quandoRaw) : parseHoraHoje(quandoRaw);
    if (!due) return ctx.reply(__rmd_wrap(`🩷 Informe tempo/hora. Ex: ${p}paineldono niver ${tipo} 30s ou ${p}paineldono niver ${tipo} 14:30`));
    agendarTesteAniversario(alvo, tipo, due, ymdArg, `paineldono ${tipo}`);
    return ctx.reply(__rmd_wrap(`🎂 ${tipo === "end" ? "Final/restauro" : "Início/teste"} agendado para *${fmtQuando(due)}*.`));
  }

  return ctx.reply(painelAniversario(p));
}

function painelSugestoes() {
  const linhas = [`╭━━━ 💡 𝐒𝐔𝐆𝐄𝐒𝐓𝐎̃𝐄𝐒 𝐑𝐄𝐂𝐄𝐁𝐈𝐃𝐀𝐒`];
  const lista = listarSugestoes(50);
  if (!lista.length) {
    linhas.push(`├› _Nenhuma sugestão recebida ainda._`);
  } else {
    linhas.push(`├› Total: *${lista.length}*`);
    linhas.push(`├›`);
    lista.forEach((b, i) => {
      linhas.push(`├› *${i + 1}.* ${b.nome || 'Anônimo'}`);
      linhas.push(`├›    📞 wa.me/${b.numero || '—'}`);
      linhas.push(`├›    🕒 ${fmtData(b.ts)} • ${b.local || '—'}`);
      linhas.push(`├›    💡 ${b.texto}`);
      linhas.push(`├›`);
    });
  }
  linhas.push(`╰› 🩷 Rayssa MD`);
  return linhas.join('\n');
}


function painelSpam(pref = "!") {
  const ativo = isAntispamAtivo();
  const { min, max } = getLimitesAntispam();
  return [
    `╭━━━ 🛡 𝐂𝐎𝐍𝐓𝐑𝐎𝐋𝐄 𝐃𝐄 𝐒𝐏𝐀𝐌`,
    `├›`,
    `├› Estado: *${ativo ? "ATIVO ✅" : "DESATIVADO ❌"}*`,
    `├› ⏳ Geral:      *${getGeralSeg()}s*`,
    `├› 👤 Individual: *${getIndivSeg()}s*`,
    `├› Limites: ${min}s – ${max}s`,
    `┣━━━━━━━━━━━━━━`,
    `├› *Comandos:*`,
    `├› ${pref}tempspam            _liga/desliga_`,
    `├› ${pref}addtempspam <seg>   _tempo geral_`,
    `├› ${pref}addtempspami <seg>  _tempo individual_`,
    `├›`,
    `├› *Atalhos deste painel:*`,
    `├› ${pref}paineldono spam 1|0`,
    `├› ${pref}paineldono spam geral <seg>`,
    `├› ${pref}paineldono spam ind   <seg>`,
    `├›`,
    `├› 💡 Se avisar 1x, não repete o aviso`,
    `├› durante a mesma janela de espera.`,
    `╰› 🩷 Rayssa MD`,
  ].join("\n");
}

async function executarPainelSpam(ctx, subArgs) {
  const p = ctx.prefixoUsado || ctx.prefixo || "!";
  const acao = String(subArgs[0] || "menu").toLowerCase();
  const val  = subArgs[1];
  const { min, max } = getLimitesAntispam();

  if (["menu", "status", "info", ""].includes(acao)) return ctx.reply(painelSpam(p));

  if (["on", "ativar", "ligar"].includes(acao)) {
    setAntispamAtivo(true);
    return ctx.reply(__rmd_wrap(`🛡 Antispam *ATIVADO*.\n\n${painelSpam(p)}`));
  }
  if (["off", "desativar", "desligar"].includes(acao)) {
    setAntispamAtivo(false);
    return ctx.reply(__rmd_wrap(`🛡 Antispam *DESATIVADO*.\n\n${painelSpam(p)}`));
  }

  if (["geral", "chat", "grupo"].includes(acao)) {
    const n = parseInt(String(val || "").replace(/[^\d]/g, ""), 10);
    if (!Number.isFinite(n)) return ctx.reply(__rmd_wrap(`🩷 Uso: ${p}paineldono spam geral <segundos>`));
    if (!setGeralSeg(n)) return ctx.reply(__rmd_wrap(`🩷 Fora dos limites (${min}s – ${max}s).`));
    return ctx.reply(__rmd_wrap(`✅ Tempo geral: *${n}s*.\n\n${painelSpam(p)}`));
  }

  if (["ind", "individual", "user", "usuario", "usuário"].includes(acao)) {
    const n = parseInt(String(val || "").replace(/[^\d]/g, ""), 10);
    if (!Number.isFinite(n)) return ctx.reply(__rmd_wrap(`🩷 Uso: ${p}paineldono spam ind <segundos>`));
    if (!setIndivSeg(n)) return ctx.reply(__rmd_wrap(`🩷 Fora dos limites (${min}s – ${max}s).`));
    return ctx.reply(__rmd_wrap(`✅ Tempo individual: *${n}s*.\n\n${painelSpam(p)}`));
  }

  return ctx.reply(painelSpam(p));
}

export default {
  nome: 'paineldono',
  aliases: ['painel', 'dpainel'],
  desc: 'Painel interativo do dono (bugs / avaliações / sugestões / aniversários)',
  categoria: 'dono',

  executar: async (ctx) => {
    if (!ctx.eDono) {
      return ctx.reply(__rmd_wrap('🩷 Apenas o *dono* acessa este painel.'));
    }

    const { reply, args, prefixoUsado, comandoNome } = ctx;
    const sub = String((args || [])[0] || '').toLowerCase();

    if (sub === 'bugs' || sub === 'bug') return reply(painelBugs());
    if (sub === 'aval' || sub === 'avaliacoes' || sub === 'avaliações') return reply(painelAvaliacoes());
    if (sub === 'sug'  || sub === 'sugestoes'  || sub === 'sugestões')  return reply(painelSugestoes());
    if (sub === 'niver' || sub === 'aniver' || sub === 'aniversario' || sub === 'aniversário') return executarPainelAniversario(ctx, (args || []).slice(1));
    if (sub === 'spam' || sub === 'antispam' || sub === 'controlespam') return executarPainelSpam(ctx, (args || []).slice(1));
    if (sub === 'ia'   || sub === 'rayssaia' || sub === 'iarayssa')      return executarPainelIA(ctx, (args || []).slice(1));

    const p = prefixoUsado;
    const cmd = comandoNome;

    if (!modoTexto(ctx)) {
      return enviarBottomSheet(ctx, {
        body: [
          `╭━━━ 👑 𝐏𝐀𝐈𝐍𝐄𝐋 𝐃𝐎 𝐃𝐎𝐍𝐎`,
          `├› Selecione abaixo o que deseja consultar.`,
          `╰› 🩷 Rayssa MD`,
        ].join('\n'),
        footer: '© Muylouco Labs • Rayssa MD 🩷',
        listTitle: '👑 Painel do Dono',
        btnLabel:  'Abrir painel',
        sections: [
          {
            title: '📊 𝐂𝐎𝐍𝐒𝐔𝐋𝐓𝐀𝐒',
            rows: [
              { title: '🐛  Lista de bugs',         description: 'Bugs reportados pelos usuários',     id: `${p}${cmd} bugs` },
              { title: '⭐  Avaliações da Rayssa',  description: 'Média, total e distribuição',        id: `${p}${cmd} aval` },
              { title: '💡  Lista de sugestões',    description: 'Sugestões enviadas pelos usuários',  id: `${p}${cmd} sug`  },
              { title: '🎂  Aniversários',           description: 'Dados, testes, horários e restauro', id: `${p}${cmd} niver` },
              { title: '🛡  Controle de spam',    description: 'Ativar/desativar e ajustar tempos', id: `${p}${cmd} spam` },
              { title: '🧠  Rayssa IA',            description: 'Global / grupo / só dono',           id: `${p}${cmd} ia` },
            ],
          },
          {
            title: '💰 𝐀𝐋𝐔𝐆𝐔𝐄𝐋',
            rows: [
              { title: '🧩  Configurar aluguel', description: 'Preços, PV e botões', id: `${p}configaluguel` },
              { title: '📋  Menu aluguel',       description: 'Comandos organizados', id: `${p}menualuguel` },
            ],
          },
        ],
      });
    }

    // fallback sem botões
    return reply([
      `╭━━━ 👑 𝐏𝐀𝐈𝐍𝐄𝐋 𝐃𝐎 𝐃𝐎𝐍𝐎`,
      `├›`,
      `├› ${p}${cmd} bugs    _— lista de bugs_`,
      `├› ${p}${cmd} aval    _— avaliações_`,
      `├› ${p}${cmd} sug     _— sugestões_`,
      `├› ${p}${cmd} niver   _— painel/testes de aniversário_`,
      `├› ${p}${cmd} spam    _— controle de spam (antispam)_`,
      `├› ${p}${cmd} ia      _— Rayssa IA (global/grupo/dono)_`,
      `├› ${p}configaluguel _— configurar aluguel_`,
      `├› ${p}menualuguel   _— menu aluguel_`,
      `╰› 🩷 Rayssa MD`,
    ].join('\n'));
  },
};
