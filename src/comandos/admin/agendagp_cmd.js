import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { setAgenda, delAgenda, getAgenda, parseDias, parseHorario, formatarDias, formatarAgendaGrupo } from "../../sistemas/agendagp.js";
import { enviarBotoes, enviarBottomSheet, btn } from "../../ajudantes/botoes.js";
import { modoTexto } from "../../ajudantes/sessao_escolha.js";
import { _agdSess } from "../../sistemas/agendagp_sess.js";

// ══════════════════════════════════════════════════════════════════════ \\
//   RAYSSA MD — admin/agendagp_cmd.js  v4.0                             \\
//                                                                        \\
//   COMANDOS:                                                            \\
//     !agendar             → padrões prontos (2 listas: fechar + abrir) \\
//     !fechargp            → configura só fechamento (fluxo guiado)     \\
//     !abrirgp             → configura só abertura  (fluxo guiado)      \\
//     !fechargp 22:00      → modo livre: todo dia às 22h                \\
//     !fechargp seg,sex 22:00 → modo livre: só seg e sex               \\
//     !fechargp seg-sex 22:00 → modo livre: seg até sex                 \\
//     !agendagp            → ver agenda / editar / remover              \\
//     !agendagp off        → remove tudo                                \\
//                                                                        \\
//   FLUXO !agendar:                                                      \\
//     1. Lista de padrões de FECHAMENTO (ex: Seg-Sex 22:00)             \\
//     2. Lista de opções de ABERTURA do mesmo padrão (ou sem abertura)  \\
//     3. Confirmação final com resumo completo                           \\
// ══════════════════════════════════════════════════════════════════════ \\





// ══════════════════════════════════════════════════════════════════════
// PADRÕES PRONTOS — cada padrão tem: nome, emoji, dias (array),
//   opções de horário de fechamento e opções de abertura correspondentes
// ══════════════════════════════════════════════════════════════════════
const PADROES_PRONTOS = [
  {
    id: "comercial",
    emoji: "🏪",
    nome: "Comercial",
    desc: "Seg-Sex — horário de escritório/loja",
    dias: [1,2,3,4,5],
    diasLabel: "Seg–Sex",
    fechamentos: ["18:00","19:00","20:00","22:00"],
    aberturas:   ["07:00","08:00","09:00","10:00"],
  },
  {
    id: "diario",
    emoji: "📅",
    nome: "Todo dia",
    desc: "Dom-Sáb — grupo ativo todos os dias",
    dias: [0,1,2,3,4,5,6],
    diasLabel: "Todo dia",
    fechamentos: ["22:00","23:00","00:00","01:00"],
    aberturas:   ["06:00","07:00","08:00","09:00"],
  },
  {
    id: "noturno",
    emoji: "🌙",
    nome: "Noturno",
    desc: "Todo dia — fecha tarde, abre de manhã cedo",
    dias: [0,1,2,3,4,5,6],
    diasLabel: "Todo dia",
    fechamentos: ["23:00","00:00","01:00","02:00"],
    aberturas:   ["05:00","06:00","07:00"],
  },
  {
    id: "balada",
    emoji: "🎉",
    nome: "Balada / Bar",
    desc: "Sex e Sáb — fecha madrugada, abre no dia seguinte",
    dias: [5,6],
    diasLabel: "Sex, Sáb",
    fechamentos: ["23:00","00:00","01:00","02:00","03:00"],
    aberturas:   ["10:00","12:00","14:00","16:00"],
  },
  {
    id: "fds",
    emoji: "🛋️",
    nome: "Fim de semana",
    desc: "Sáb e Dom — só nos finais de semana",
    dias: [0,6],
    diasLabel: "Sáb, Dom",
    fechamentos: ["22:00","23:00","00:00"],
    aberturas:   ["08:00","09:00","10:00"],
  },
  {
    id: "manha",
    emoji: "☀️",
    nome: "Manhã",
    desc: "Seg-Sex — fecha ao meio-dia, abre cedo",
    dias: [1,2,3,4,5],
    diasLabel: "Seg–Sex",
    fechamentos: ["12:00","13:00","14:00"],
    aberturas:   ["06:00","07:00","08:00"],
  },
  {
    id: "tarde",
    emoji: "🌅",
    nome: "Tarde/Noite",
    desc: "Seg-Sex — grupo da tarde",
    dias: [1,2,3,4,5],
    diasLabel: "Seg–Sex",
    fechamentos: ["20:00","21:00","22:00","23:00"],
    aberturas:   ["12:00","13:00","14:00","15:00"],
  },
  {
    id: "escolar",
    emoji: "🎓",
    nome: "Escolar",
    desc: "Seg-Sex — horário de aula",
    dias: [1,2,3,4,5],
    diasLabel: "Seg–Sex",
    fechamentos: ["17:00","18:00","19:00"],
    aberturas:   ["06:00","07:00","07:30","08:00"],
  },
  {
    id: "seg_sex_livre",
    emoji: "📋",
    nome: "Seg–Sex (livre)",
    desc: "Seg-Sex — escolho os horários",
    dias: [1,2,3,4,5],
    diasLabel: "Seg–Sex",
    fechamentos: null, // null = pede horário por texto
    aberturas:   null,
  },
  {
    id: "diario_livre",
    emoji: "📋",
    nome: "Todo dia (livre)",
    desc: "Todo dia — escolho os horários",
    dias: [0,1,2,3,4,5,6],
    diasLabel: "Todo dia",
    fechamentos: null,
    aberturas:   null,
  },
];

// ══════════════════════════════════════════════════════════════════════
// SESSÕES — mutex por grupo (1 admin configura por vez)
// ══════════════════════════════════════════════════════════════════════
const TIMEOUT_MS = 2 * 60_000; // 2 minutos
// _agdSess importado de agendagp_sess.js — singleton compartilhado entre
// o import estático (bot.js) e o import dinâmico do handler (?v=timestamp),
// que criam instâncias ESM diferentes. Todos leem/escrevem no mesmo Map.
const _sess = _agdSess;

function _chave(jid) { return `agd:${jid}`; }

function grupoOcupado(jid, adminNum) {
  const s = _sess.get(_chave(jid));
  return s && s.adminNum !== adminNum;
}

function setSess(jid, adminNum, data) {
  const k = _chave(jid);
  const ant = _sess.get(k);
  if (ant) clearTimeout(ant._t);
  const _t = setTimeout(async () => {
    const s = _sess.get(k);
    if (s) {
      _sess.delete(k);
      try { if (s._exp) await s._exp(); } catch {}
    }
  }, TIMEOUT_MS);
  _sess.set(k, { ...data, adminNum, jid, _t });
}

function getSess(jid, adminNum) {
  const s = _sess.get(_chave(jid));
  // Aceita se o adminNum bate OU se a sessão não tem adminNum registrado
  // (fallback para resolver casos de LID onde o número pode variar entre msgs)
  if (!s) return null;
  if (s.adminNum === adminNum) return s;
  // LID fallback: compara só os dígitos numéricos finais
  const digS = String(s.adminNum || '').replace(/\D/g, '').slice(-11);
  const digA = String(adminNum   || '').replace(/\D/g, '').slice(-11);
  return (digS && digA && digS === digA) ? s : null;
}

function delSess(jid) {
  const k = _chave(jid);
  const s = _sess.get(k);
  if (s) { clearTimeout(s._t); _sess.delete(k); }
}

function renovar(jid, adminNum) {
  const k = _chave(jid);
  const s = _sess.get(k);
  if (!s) return;
  const digS = String(s.adminNum || '').replace(/\D/g, '').slice(-11);
  const digA = String(adminNum   || '').replace(/\D/g, '').slice(-11);
  if (s.adminNum !== adminNum && !(digS && digA && digS === digA)) return;
  clearTimeout(s._t);
  const _t = setTimeout(async () => {
    _sess.delete(k);
    try { if (s._exp) await s._exp(); } catch {}
  }, TIMEOUT_MS);
  s._t = _t;
}

// ══════════════════════════════════════════════════════════════════════
// HELPERS DE UI
// ══════════════════════════════════════════════════════════════════════
function tipoEmoji(tipo) { return tipo === "fechar" ? "🔒" : "🔓"; }
function tipoLabel(tipo) { return tipo === "fechar" ? "Fechamento" : "Abertura"; }
function tipoOposto(t)   { return t === "fechar" ? "abrir" : "fechar"; }

async function enviarLista(ctx, { corpo, footer, seccoes }) {
  // iOS / sem botões → fallback direto sem tentar interactiveMessage
  if (!modoTexto(ctx)) {
    try {
      await enviarBottomSheet(ctx, {
      body:      corpo,
      footer:    footer || '🩷 Rayssa MD • expira em 2 min',
      listTitle: '📋 Selecionar',
      sections:  seccoes,
    });
      return;
    } catch {}
  }
  // fallback numérico
  const L = ["╭━━━ 📋 *SELECIONE UMA OPÇÃO*", `├› ${corpo}`, "│"];
  let n = 1;
  for (const sec of seccoes) {
    if (sec.title) L.push(`┣━━ *${sec.title}*`);
    for (const r of sec.rows) {
      L.push(`├› *${n++}.* ${r.title}`);
      if (r.description) L.push(`│   _${r.description}_`);
    }
    L.push("│");
  }
  L.push("├› _Digite o número • *0* cancela_", "╰━━━━━━━━━━━━━━");
  await ctx.reply(L.join("\n"));
}

async function enviarOpcoes(ctx, { corpo, opcoes }) {
  // iOS / sem botões → fallback direto
  if (!modoTexto(ctx)) {
    try {
      await enviarBottomSheet(ctx, {
      body:      corpo,
      footer:    '🩷 Rayssa MD • expira em 2 min',
      listTitle: '📋 Selecionar',
      sections:  [{ title: 'Opções', rows: opcoes.map(o => ({ title: o.label, id: o.id })) }],
    });
      return;
    } catch {}
  }
  const L = ["╭━━━ 🩷 *RAYSSA MD*", `├› ${corpo}`, "│"];
  for (let i = 0; i < opcoes.length; i++)
    L.push(`├› *${i+1}.* ${opcoes[i].label}`);
  L.push("├› _Digite o número • *0* cancela_", "╰━━━━━━━━━━━━━━");
  await ctx.reply(L.join("\n"));
}

// ══════════════════════════════════════════════════════════════════════
// FLUXO !agendar — ETAPA 1: lista de padrões de fechamento
// ══════════════════════════════════════════════════════════════════════
async function menuPadroesFechar(ctx) {
  setSess(ctx.jid, ctx.autorNumber, {
    etapa: "padrao_fechar",
    _exp: () => ctx.reply(__rmd_wrap("⏱️ Sessão expirada. Use *!agendar* para recomeçar.")),
  });

  const rows = PADROES_PRONTOS.map(p => ({
    title: `${p.emoji} ${p.nome} — ${p.diasLabel}`,
    description: p.desc,
    id: `agdp_fechar:${p.id}`,
  }));

  await enviarLista(ctx, {
    corpo: "🔒 *PADRÃO DE FECHAMENTO*\n\nEscolha o padrão que mais combina com seu grupo:",
    seccoes: [{ title: "📆 Padrões disponíveis", rows }],
  });
}

// ETAPA 1b: padrão livre — pede horário de fechamento por texto
async function pedirHorarioLivre(ctx, padrao, tipo) {
  setSess(ctx.jid, ctx.autorNumber, {
    etapa: "hora_livre",
    padrao,
    tipo,
    _exp: () => ctx.reply(__rmd_wrap("⏱️ Sessão expirada. Nenhuma alteração foi feita.")),
  });
  const emoji = tipoEmoji(tipo);
  const label = tipoLabel(tipo).toLowerCase();
  await ctx.reply(
    `╭━━━ ${emoji} *HORÁRIO DE ${tipoLabel(tipo).toUpperCase()}*\n` +
    `│\n` +
    `├› Padrão: *${padrao.emoji} ${padrao.nome}* (${padrao.diasLabel})\n` +
    `│\n` +
    `├› Digite o horário de *${label}*:\n` +
    `├› Ex: *22:00* • *23h* • *06h30*\n` +
    `│\n` +
    `├› ⏱️ _Expira em 2 minutos_\n` +
    `├› _*0* para cancelar_\n` +
    `╰━━━━━━━━━━━━━━`
  );
}

// ETAPA 2: lista de horários de abertura (filtrada pro mesmo padrão)
async function menuOpcoesAbertura(ctx, padrao, horarioFechar) {
  setSess(ctx.jid, ctx.autorNumber, {
    etapa: "padrao_abrir",
    padrao,
    horarioFechar,
    _exp: () => ctx.reply(__rmd_wrap("⏱️ Sessão expirada. Nenhuma alteração foi feita.")),
  });

  let rows;
  if (padrao.aberturas) {
    rows = padrao.aberturas.map(h => ({
      title: `🔓 Abre às ${h}`,
      description: `${padrao.diasLabel} às ${h}`,
      id: `agdp_abrir:${h}`,
    }));
    rows.push({ title: "✏️ Digitar horário", description: "Outro horário", id: "agdp_abrir:livre" });
  } else {
    // padrão livre — opção de digitar
    rows = [{ title: "✏️ Digitar horário", description: "Ex: 07:00 ou 08h30", id: "agdp_abrir:livre" }];
  }

  rows.push({
    title: "🚫 Sem abertura automática",
    description: "Grupo abre manualmente",
    id: "agdp_abrir:nao",
  });

  await enviarLista(ctx, {
    corpo:
      `🔓 *HORÁRIO DE ABERTURA*\n\n` +
      `🔒 Fechamento: *${padrao.diasLabel}* às *${horarioFechar}*\n\n` +
      `Escolha o horário em que o grupo deve *abrir* automaticamente:`,
    seccoes: [{ title: "⏰ Opções de abertura", rows }],
  });
}

// ETAPA 3: confirmação final com resumo completo
async function confirmarPadrao(ctx, padrao, horarioFechar, horarioAbrir) {
  const temAbertura = horarioAbrir && horarioAbrir !== "nao";

  setSess(ctx.jid, ctx.autorNumber, {
    etapa: "confirmar_padrao",
    padrao,
    horarioFechar,
    horarioAbrir: temAbertura ? horarioAbrir : null,
    _exp: () => ctx.reply(__rmd_wrap("⏱️ Sessão expirada. Nenhuma alteração foi feita.")),
  });

  const L = [
    `╭━━━ ✅ *CONFIRMAR AGENDAMENTO*`,
    `│`,
    `├› ${padrao.emoji} *${padrao.nome}*`,
    `│`,
    `├━━ 🔒 Fechamento:`,
    `├› ${padrao.diasLabel} às *${horarioFechar}*`,
  ];
  if (temAbertura) {
    L.push(`├━━ 🔓 Abertura:`);
    L.push(`├› ${padrao.diasLabel} às *${horarioAbrir}*`);
  } else {
    L.push(`├━━ 🚫 Sem abertura automática`);
  }
  L.push(`│`);
  L.push(`├› Tudo certo? Confirme abaixo:`);
  L.push(`╰━━━━━━━━━━━━━━`);

  await enviarOpcoes(ctx, {
    corpo: L.join("\n"),
    opcoes: [
      { label: "✅ Confirmar e salvar",  id: "agdp_ok:sim" },
      { label: "✏️ Refazer",             id: "agdp_ok:refazer" },
      { label: "❌ Cancelar",            id: "agdp_ok:nao" },
    ],
  });
}

// ══════════════════════════════════════════════════════════════════════
// FLUXO !fechargp / !abrirgp — guiado por dias + horário
// ══════════════════════════════════════════════════════════════════════

// Padrões de dias do menu guiado
const DIAS_OPCOES = [
  { id: "todos",  label: "Todo dia",       desc: "Dom a Sáb",    dias: [0,1,2,3,4,5,6] },
  { id: "uteis",  label: "Seg–Sex",        desc: "Dias úteis",   dias: [1,2,3,4,5]     },
  { id: "fds",    label: "Sáb e Dom",      desc: "Fim de semana",dias: [0,6]            },
  { id: "seg",    label: "Seg",            desc: "Só segunda",   dias: [1]              },
  { id: "ter",    label: "Ter",            desc: "Só terça",     dias: [2]              },
  { id: "qua",    label: "Qua",            desc: "Só quarta",    dias: [3]              },
  { id: "qui",    label: "Qui",            desc: "Só quinta",    dias: [4]              },
  { id: "sex",    label: "Sex",            desc: "Só sexta",     dias: [5]              },
  { id: "sab",    label: "Sáb",            desc: "Só sábado",    dias: [6]              },
  { id: "dom",    label: "Dom",            desc: "Só domingo",   dias: [0]              },
  { id: "custom", label: "✏️ Personalizado", desc: "Digitar dias",dias: null             },
];

async function menuEscolhaDias(ctx, tipo) {
  const atuais = getAgenda(ctx.jid).filter(r => r.tipo === tipo);
  let corpo = `${tipoEmoji(tipo)} *${tipoLabel(tipo).toUpperCase()} AUTOMÁTICO*`;
  if (atuais.length) {
    corpo += `\n\n⚠️ _Atual (será substituído):_`;
    for (const r of atuais) corpo += `\n› ${formatarDias(r.dias)} → ${r.horario}`;
  }
  corpo += "\n\nQuais dias?";

  setSess(ctx.jid, ctx.autorNumber, {
    etapa: "escolher_dias",
    tipo,
    _exp: () => ctx.reply(__rmd_wrap("⏱️ Sessão expirada. Nenhuma alteração foi feita.")),
  });

  await enviarLista(ctx, {
    corpo,
    seccoes: [
      {
        title: "⚡ Grupos de dias",
        rows: DIAS_OPCOES.slice(0, 3).map(p => ({
          title: p.label, description: p.desc, id: `agd_dias:${p.id}`,
        })),
      },
      {
        title: "📆 Dias individuais",
        rows: DIAS_OPCOES.slice(3, 10).map(p => ({
          title: p.label, description: p.desc, id: `agd_dias:${p.id}`,
        })),
      },
      {
        title: "🛠️ Personalizado",
        rows: [{ title: "✏️ Digitar dias", description: "ex: seg,qui,sex ou seg-sex", id: "agd_dias:custom" }],
      },
    ],
  });
}

async function pedirHorario(ctx, tipo, dias, diasLabel) {
  setSess(ctx.jid, ctx.autorNumber, {
    etapa: "pedir_hora",
    tipo, dias, diasLabel,
    _exp: () => ctx.reply(__rmd_wrap("⏱️ Sessão expirada. Nenhuma alteração foi feita.")),
  });
  await ctx.reply(
    `╭━━━ ${tipoEmoji(tipo)} *HORÁRIO DE ${tipoLabel(tipo).toUpperCase()}*\n` +
    `│\n` +
    `├› Dias: *${diasLabel}*\n` +
    `│\n` +
    `├› Qual horário?\n` +
    `├› Ex: *22:00* • *06h30* • *23h*\n` +
    `│\n` +
    `├› ⏱️ _Expira em 2 minutos_\n` +
    `├› _*0* para cancelar_\n` +
    `╰━━━━━━━━━━━━━━`
  );
}

async function confirmarSimples(ctx, tipo, dias, diasLabel, horario) {
  setSess(ctx.jid, ctx.autorNumber, {
    etapa: "confirmar_simples",
    tipo, dias, horario,
    _exp: () => ctx.reply(__rmd_wrap("⏱️ Sessão expirada. Nenhuma alteração foi feita.")),
  });
  const corpo =
    `${tipoEmoji(tipo)} *${tipoLabel(tipo).toUpperCase()} AUTOMÁTICO*\n\n` +
    `📅 Dias: *${diasLabel}*\n` +
    `⏰ Horário: *${horario}*\n\n` +
    `Confirmar?`;
  await enviarOpcoes(ctx, {
    corpo,
    opcoes: [
      { label: "✅ Confirmar", id: "agd_conf:sim" },
      { label: "❌ Cancelar",  id: "agd_conf:nao" },
    ],
  });
}

async function perguntarOposto(ctx, tipoFeito, diasFeitos, horarioFeito) {
  const op = tipoOposto(tipoFeito);
  const rows = getAgenda(ctx.jid).filter(r => r.tipo === op);
  let corpo = `✅ *${tipoLabel(tipoFeito)}* salvo!\n📅 ${formatarDias(diasFeitos)} às ${horarioFeito}\n\n`;
  if (rows.length) {
    corpo += `Já existe *${tipoLabel(op).toLowerCase()}* configurado:\n`;
    for (const r of rows) corpo += `› ${formatarDias(r.dias)} → ${r.horario}\n`;
    corpo += `\nDeseja reconfigurar?`;
  } else {
    corpo += `Deseja configurar também a *${tipoLabel(op).toLowerCase()}* automática?`;
  }

  setSess(ctx.jid, ctx.autorNumber, {
    etapa: "perguntar_oposto",
    tipo: op,
    _exp: () => ctx.reply(__rmd_wrap("⏱️ Sessão encerrada. Agenda salva!")),
  });

  await enviarOpcoes(ctx, {
    corpo,
    opcoes: [
      { label: `${tipoEmoji(op)} Sim, configurar ${tipoLabel(op).toLowerCase()}`, id: "agd_op:sim" },
      { label: "🚫 Não, encerrar", id: "agd_op:nao" },
    ],
  });
}

// ══════════════════════════════════════════════════════════════════════
// MODO LIVRE — !fechargp 22:00 / !fechargp seg,sex 22:00
// ══════════════════════════════════════════════════════════════════════
async function executarModoLivre(ctx, tipo, args) {
  const ultimo  = args[args.length - 1];
  const horario = parseHorario(ultimo);
  if (!horario) {
    await ctx.reply(__rmd_wrap("🩷 Horário inválido.\n\nExemplos: `22:00` • `06h30` • `23h`"));
    return;
  }

  let dias, diasLabel;
  if (args.length === 1) {
    dias = [0,1,2,3,4,5,6];
    diasLabel = "Todo dia";
  } else {
    const diasStr = args.slice(0, -1).join(" ");
    dias = parseDias(diasStr);
    if (!dias) {
      await ctx.reply(
        __rmd_wrap(
          "🩷 Dias inválidos.\n\n*Exemplos:*\n" +
          `\`!${tipo}gp 22:00\`\n` +
          `\`!${tipo}gp seg,sex 22:00\`\n` +
          `\`!${tipo}gp seg-sex 22:00\`\n` +
          `\`!${tipo}gp ter,qui,sab 23:00\``
        )
      );
      return;
    }
    diasLabel = formatarDias(dias);
  }

  await confirmarSimples(ctx, tipo, dias, diasLabel, horario);
}

// ══════════════════════════════════════════════════════════════════════
// INTERCEPTOR PRINCIPAL
// ══════════════════════════════════════════════════════════════════════
// Normaliza título de single_select → id esperado, por etapa
function _normalizarTexto(txt, etapa) {
  const t = txt.trim();
  const lo = t.toLowerCase();

  // Se já é um id válido (começa com agd_ ou agdp_), retorna direto
  if (/^agd[p]?_/.test(lo)) return t;

  switch (etapa) {
    case "iniciar":
      if (/padrões|padr.es|agendar/i.test(t))    return "agd_iniciar:agendar";
      if (/fech/i.test(t))                         return "agd_iniciar:fechar";
      if (/abri/i.test(t))                         return "agd_iniciar:abrir";
      if (/remover|deletar|off/i.test(t))          return "agd_iniciar:off";
      break;
    case "confirmar_padrao":
      if (/confirmar|salvar|sim/i.test(t))         return "agdp_ok:sim";
      if (/refazer|redo/i.test(t))                 return "agdp_ok:refazer";
      if (/cancelar|não|nao/i.test(t))             return "agdp_ok:nao";
      break;
    case "confirmar_simples":
      if (/confirmar|sim/i.test(t))                return "agd_conf:sim";
      if (/cancelar|não|nao/i.test(t))             return "agd_conf:nao";
      break;
    case "perguntar_oposto":
      if (/sim|configur/i.test(t))                 return "agd_op:sim";
      if (/não|nao|encerrar/i.test(t))             return "agd_op:nao";
      break;
  }
  return t;
}

async function interceptarAgendaGp(ctx) {
  const sess = getSess(ctx.jid, ctx.autorNumber);
  if (!sess) return false;

  const txtRaw = (ctx.texto || ctx.body || "").trim();

  // Cancelar universal (mesmo se a msg só tiver "0"/"cancelar")
  const txLoCancel = txtRaw.toLowerCase();
  if (txtRaw === "0" || txLoCancel === "cancelar") {
    delSess(ctx.jid);
    await ctx.reply(__rmd_wrap("🩷 Cancelado. Nenhuma alteração foi feita."));
    return true;
  }

  // Sem texto → bloqueia a msg (não deixa virar comando/IA) e nudga.
  if (!txtRaw) {
    await ctx.reply(__rmd_wrap(
      `🩷 Você está no meio de um *agendamento*.\n` +
      `Termine o passo atual ou envie *cancelar* para sair.`
    ));
    return true;
  }

  // Se a msg parecer um comando (começa com prefixo), pede pra finalizar antes.
  const prefixoAtual = ctx.prefixo || "!";
  if (txtRaw.startsWith(prefixoAtual)) {
    await ctx.reply(__rmd_wrap(
      `🩷 Você está no meio de um *agendamento*.\n` +
      `Termine seu agendamento ou envie *cancelar* para sair.`
    ));
    return true;
  }

  // Normaliza título → id quando vier de single_select
  const txt  = _normalizarTexto(txtRaw, sess.etapa);
  const txLo = txt.toLowerCase();

  // Atualiza ctx.texto para que comparações abaixo funcionem
  if (txt !== txtRaw) ctx.texto = txt;

  renovar(ctx.jid, ctx.autorNumber);


  // ─── FLUXO !agendar ─────────────────────────────────────

  // Etapa 1: escolha do padrão de fechamento
  if (sess.etapa === "padrao_fechar") {
    let padraoId = null;
    if (txLo.startsWith("agdp_fechar:")) padraoId = txLo.split(":")[1];
    else {
      const n = parseInt(txt, 10);
      if (!isNaN(n) && n >= 1 && n <= PADROES_PRONTOS.length)
        padraoId = PADROES_PRONTOS[n-1].id;
    }
    if (!padraoId) {
      await ctx.reply(__rmd_wrap("🩷 Selecione um padrão da lista ou digite o número."));
      return true;
    }
    const padrao = PADROES_PRONTOS.find(p => p.id === padraoId);
    if (!padrao) { await ctx.reply(__rmd_wrap("🩷 Padrão inválido.")); return true; }

    if (!padrao.fechamentos) {
      // padrão livre → pede horário por texto
      await pedirHorarioLivre(ctx, padrao, "fechar");
    } else {
      // padrão com lista de horários → manda lista de horários de fechamento
      setSess(ctx.jid, ctx.autorNumber, {
        etapa: "hora_padrao_fechar",
        padrao,
        _exp: () => ctx.reply(__rmd_wrap("⏱️ Sessão expirada.")),
      });
      const rows = padrao.fechamentos.map(h => ({
        title: `🔒 Fecha às ${h}`,
        description: `${padrao.diasLabel} às ${h}`,
        id: `agdp_hfechar:${h}`,
      }));
      rows.push({ title: "✏️ Digitar horário", description: "Outro horário", id: "agdp_hfechar:livre" });
      await enviarLista(ctx, {
        corpo:
          `🔒 *HORÁRIO DE FECHAMENTO*\n\n` +
          `${padrao.emoji} *${padrao.nome}* — ${padrao.diasLabel}\n\n` +
          `Escolha o horário em que o grupo deve *fechar*:`,
        seccoes: [{ title: "⏰ Horários de fechamento", rows }],
      });
    }
    return true;
  }

  // Etapa 1b: horário de fechamento do padrão (lista)
  if (sess.etapa === "hora_padrao_fechar") {
    let horario = null;
    if (txLo.startsWith("agdp_hfechar:")) {
      const val = txLo.split(":").slice(1).join(":");
      if (val === "livre") {
        await pedirHorarioLivre(ctx, sess.padrao, "fechar");
        return true;
      }
      horario = parseHorario(val);
    } else {
      const n = parseInt(txt, 10);
      const lista = [...(sess.padrao.fechamentos || []), "livre"];
      if (!isNaN(n) && n >= 1 && n <= lista.length) {
        if (lista[n-1] === "livre") { await pedirHorarioLivre(ctx, sess.padrao, "fechar"); return true; }
        horario = parseHorario(lista[n-1]);
      } else horario = parseHorario(txt);
    }
    if (!horario) {
      await ctx.reply(__rmd_wrap("🩷 Horário inválido. Ex: `22:00` • `23h`"));
      return true;
    }
    await menuOpcoesAbertura(ctx, sess.padrao, horario);
    return true;
  }

  // Etapa 1c: horário livre digitado
  if (sess.etapa === "hora_livre") {
    const horario = parseHorario(txt);
    if (!horario) {
      await ctx.reply(__rmd_wrap("🩷 Horário inválido. Ex: `22:00` • `23h` • `06h30`"));
      return true;
    }
    if (sess.tipo === "fechar") {
      await menuOpcoesAbertura(ctx, sess.padrao, horario);
    } else {
      // abertura livre → vai pra confirmação
      await confirmarPadrao(ctx, sess.padrao, sess.horarioFechar, horario);
    }
    return true;
  }

  // Etapa 2: escolha do horário de abertura
  if (sess.etapa === "padrao_abrir") {
    let horarioAbrir = null;

    if (txLo.startsWith("agdp_abrir:")) {
      const val = txLo.split(":").slice(1).join(":");
      if (val === "nao") {
        await confirmarPadrao(ctx, sess.padrao, sess.horarioFechar, "nao");
        return true;
      }
      if (val === "livre") {
        await pedirHorarioLivre(ctx, sess.padrao, "abrir");
        // guarda o horario fechar na nova sess
        const s = getSess(ctx.jid, ctx.autorNumber);
        if (s) s.horarioFechar = sess.horarioFechar;
        return true;
      }
      horarioAbrir = parseHorario(val);
    } else {
      const opcoes = sess.padrao.aberturas
        ? [...sess.padrao.aberturas, "livre", "nao"]
        : ["livre", "nao"];
      const n = parseInt(txt, 10);
      if (!isNaN(n) && n >= 1 && n <= opcoes.length) {
        const v = opcoes[n-1];
        if (v === "nao")  { await confirmarPadrao(ctx, sess.padrao, sess.horarioFechar, "nao"); return true; }
        if (v === "livre") {
          await pedirHorarioLivre(ctx, sess.padrao, "abrir");
          const s = getSess(ctx.jid, ctx.autorNumber);
          if (s) s.horarioFechar = sess.horarioFechar;
          return true;
        }
        horarioAbrir = parseHorario(v);
      } else horarioAbrir = parseHorario(txt);
    }

    if (!horarioAbrir) {
      await ctx.reply(__rmd_wrap("🩷 Horário inválido. Ex: `06:00` • `08h`"));
      return true;
    }
    await confirmarPadrao(ctx, sess.padrao, sess.horarioFechar, horarioAbrir);
    return true;
  }

  // Etapa 3: confirmação do padrão
  if (sess.etapa === "confirmar_padrao") {
    let resp = null;
    if (txLo === "agdp_ok:sim"     || txt === "1") resp = "sim";
    if (txLo === "agdp_ok:refazer" || txt === "2") resp = "refazer";
    if (txLo === "agdp_ok:nao"     || txt === "3") resp = "nao";

    if (!resp) { await ctx.reply(__rmd_wrap("🩷 Selecione uma das opções.")); return true; }
    if (resp === "nao") {
      delSess(ctx.jid);
      await ctx.reply(__rmd_wrap("🩷 Cancelado. Nenhuma alteração foi feita."));
      return true;
    }
    if (resp === "refazer") {
      delSess(ctx.jid);
      await menuPadroesFechar(ctx);
      return true;
    }

    // Salvar
    const { padrao, horarioFechar, horarioAbrir } = sess;
    setAgenda(ctx.jid, "fechar", [{ dias: padrao.dias, horario: horarioFechar }]);
    if (horarioAbrir) setAgenda(ctx.jid, "abrir",  [{ dias: padrao.dias, horario: horarioAbrir }]);
    else              delAgenda(ctx.jid, "abrir");
    delSess(ctx.jid);

    const resumo = formatarAgendaGrupo(ctx.jid);
    await ctx.reply(
      (resumo || "✅ Agenda salva!") +
      "\n\n_Use *!agendagp* para gerenciar a qualquer momento._"
    );
    return true;
  }

  // ─── FLUXO !fechargp / !abrirgp ─────────────────────────

  // Etapa iniciar (vindo do !agendagp)
  if (sess.etapa === "iniciar") {
    let tipo = null;
    if (txLo === "agd_iniciar:fechar" || txt === "1") tipo = "fechar";
    if (txLo === "agd_iniciar:abrir"  || txt === "2") tipo = "abrir";
    if (txLo === "agd_iniciar:off"    || txt === "3") {
      delSess(ctx.jid);
      delAgenda(ctx.jid, null);
      await ctx.reply(__rmd_wrap("🩷 Todos os agendamentos removidos."));
      return true;
    }
    if (!tipo) { await ctx.reply(__rmd_wrap("🩷 Selecione uma das opções.")); return true; }
    delSess(ctx.jid);
    await menuEscolhaDias(ctx, tipo);
    return true;
  }

  // Etapa: escolher dias
  if (sess.etapa === "escolher_dias") {
    let diasId = null;
    if (txLo.startsWith("agd_dias:")) diasId = txLo.split(":")[1];
    else {
      const n = parseInt(txt, 10);
      if (!isNaN(n) && n >= 1 && n <= DIAS_OPCOES.length) diasId = DIAS_OPCOES[n-1].id;
    }
    if (!diasId) { await ctx.reply(__rmd_wrap("🩷 Selecione uma opção da lista.")); return true; }

    if (diasId === "custom") {
      setSess(ctx.jid, ctx.autorNumber, {
        etapa: "pedir_dias_custom",
        tipo: sess.tipo,
        _exp: () => ctx.reply(__rmd_wrap("⏱️ Sessão expirada.")),
      });
      await ctx.reply(
        `╭━━━ 📅 *DIAS PERSONALIZADOS*\n│\n` +
        `├› *Vírgula* = dias específicos\n` +
        `├› *Traço*   = intervalo\n│\n` +
        `├› Exemplos:\n` +
        `├›  \`seg,sex\`     → só seg e sex\n` +
        `├›  \`seg-sex\`     → seg até sex\n` +
        `├›  \`ter,qui,sab\` → ter, qui e sab\n│\n` +
        `├› ⏱️ _Expira em 2 minutos_ • *0* cancela\n` +
        `╰━━━━━━━━━━━━━━`
      );
      return true;
    }

    const opcao = DIAS_OPCOES.find(d => d.id === diasId);
    if (!opcao) { await ctx.reply(__rmd_wrap("🩷 Opção inválida.")); return true; }
    await pedirHorario(ctx, sess.tipo, opcao.dias, opcao.label);
    return true;
  }

  // Etapa: dias custom por texto
  if (sess.etapa === "pedir_dias_custom") {
    const dias = parseDias(txt);
    if (!dias) {
      await ctx.reply(__rmd_wrap("🩷 Não entendi.\n\nUse vírgula: `seg,sex` ou traço: `seg-sex`"));
      return true;
    }
    await pedirHorario(ctx, sess.tipo, dias, formatarDias(dias));
    return true;
  }

  // Etapa: pedir horário
  if (sess.etapa === "pedir_hora") {
    const horario = parseHorario(txt);
    if (!horario) {
      await ctx.reply(__rmd_wrap("🩷 Horário inválido.\n\nFormatos: `22:00` • `06h30` • `23h`"));
      return true;
    }
    await confirmarSimples(ctx, sess.tipo, sess.dias, sess.diasLabel, horario);
    return true;
  }

  // Etapa: confirmar simples
  if (sess.etapa === "confirmar_simples") {
    let resp = null;
    if (txLo === "agd_conf:sim" || txt === "1") resp = "sim";
    if (txLo === "agd_conf:nao" || txt === "2") resp = "nao";
    if (!resp) { await ctx.reply(__rmd_wrap("🩷 Selecione *Confirmar* ou *Cancelar*.")); return true; }

    if (resp === "nao") {
      delSess(ctx.jid);
      await ctx.reply(__rmd_wrap("🩷 Cancelado."));
      return true;
    }

    setAgenda(ctx.jid, sess.tipo, [{ dias: sess.dias, horario: sess.horario }]);
    const diasSalvos = sess.dias;
    const horarioSalvo = sess.horario;
    const tipoSalvo = sess.tipo;
    delSess(ctx.jid);
    await perguntarOposto(ctx, tipoSalvo, diasSalvos, horarioSalvo);
    return true;
  }

  // Etapa: perguntar oposto
  if (sess.etapa === "perguntar_oposto") {
    let resp = null;
    if (txLo === "agd_op:sim" || txt === "1") resp = "sim";
    if (txLo === "agd_op:nao" || txt === "2") resp = "nao";
    if (!resp) { await ctx.reply(__rmd_wrap("🩷 Selecione uma das opções.")); return true; }

    if (resp === "nao") {
      delSess(ctx.jid);
      const resumo = formatarAgendaGrupo(ctx.jid);
      await ctx.reply(
        (resumo || "✅ Agendamento salvo!") +
        "\n\n_Use *!agendagp* para gerenciar a qualquer momento._"
      );
      return true;
    }

    delSess(ctx.jid);
    await menuEscolhaDias(ctx, sess.tipo);
    return true;
  }

  return false;
}

// ══════════════════════════════════════════════════════════════════════
// HANDLER DE CADA COMANDO
// ══════════════════════════════════════════════════════════════════════
async function executarFechaAbri(ctx, tipo) {
  const args = ctx.args || [];
  const sub  = (args[0] || "").toLowerCase();

  if (sub === "ver" || sub === "status" || sub === "agenda") {
    const r = formatarAgendaGrupo(ctx.jid);
    await ctx.reply(r || __rmd_wrap("🩷 Nenhum agendamento configurado."));
    return;
  }
  if (sub === "off" || sub === "remover" || sub === "deletar") {
    delAgenda(ctx.jid, tipo);
    await ctx.reply(__rmd_wrap(`🩷 Agendamento de *${tipoLabel(tipo).toLowerCase()}* removido.`));
    return;
  }
  if (grupoOcupado(ctx.jid, ctx.autorNumber)) {
    await ctx.reply(__rmd_wrap("🩷 Outro admin está configurando agora.\n\n_Aguarde a sessão expirar (2 min)._"));
    return;
  }
  // Modo livre com argumento de horário
  if (args.length >= 1 && parseHorario(args[args.length - 1])) {
    await executarModoLivre(ctx, tipo, args);
    return;
  }
  // Fluxo guiado
  await menuEscolhaDias(ctx, tipo);
}

// ══════════════════════════════════════════════════════════════════════
// EXPORTAR
// ══════════════════════════════════════════════════════════════════════
export default [
  {
    nome: "agendar",
    aliases: ["agendamento", "agendamentos", "padraoagenda", "agendargp"],
    desc: "Padrões prontos de agendamento para o grupo",
    soGrupo: true,
    precisaAdmin: true,
    executar: async (ctx) => {
      if (grupoOcupado(ctx.jid, ctx.autorNumber)) {
        await ctx.reply(__rmd_wrap("🩷 Outro admin está configurando agora.\n\n_Aguarde (2 min)._"));
        return;
      }
      await menuPadroesFechar(ctx);
    },
  },
  {
    nome: "fechargp",
    aliases: ["fechargrupo", "fechagrupo"],
    desc: "Agendar fechamento automático do grupo",
    soGrupo: true,
    precisaAdmin: true,
    executar: (ctx) => executarFechaAbri(ctx, "fechar"),
  },
  {
    nome: "abrirgp",
    aliases: ["abrirgrupo", "abregrupo"],
    desc: "Agendar abertura automática do grupo",
    soGrupo: true,
    precisaAdmin: true,
    executar: (ctx) => executarFechaAbri(ctx, "abrir"),
  },
  {
    nome: "agendagp",
    aliases: ["agendagrupo", "veragenda"],
    desc: "Ver e gerenciar agenda de abertura/fechamento",
    soGrupo: true,
    precisaAdmin: true,
    executar: async (ctx) => {
      const sub = (ctx.args?.[0] || "").toLowerCase();

      if (sub === "off" || sub === "remover" || sub === "deletar") {
        const qual = (ctx.args?.[1] || "").toLowerCase();
        if (qual === "fechar" || qual === "fechamento")     { delAgenda(ctx.jid, "fechar"); await ctx.reply(__rmd_wrap("🩷 Agendamento de *fechamento* removido.")); }
        else if (qual === "abrir" || qual === "abertura")   { delAgenda(ctx.jid, "abrir");  await ctx.reply(__rmd_wrap("🩷 Agendamento de *abertura* removido.")); }
        else                                                { delAgenda(ctx.jid, null);     await ctx.reply(__rmd_wrap("🩷 Todos os agendamentos removidos.")); }
        return;
      }

      if (grupoOcupado(ctx.jid, ctx.autorNumber)) {
        await ctx.reply(__rmd_wrap("🩷 Outro admin está configurando agora. Aguarde (2 min)."));
        return;
      }

      const resumo = formatarAgendaGrupo(ctx.jid);
      const opcoes = resumo
        ? [
            { label: "🗓️ Padrões prontos (!agendar)", id: "agd_iniciar:agendar" },
            { label: "🔒 Editar fechamento",          id: "agd_iniciar:fechar"  },
            { label: "🔓 Editar abertura",             id: "agd_iniciar:abrir"  },
            { label: "🗑️ Remover tudo",               id: "agd_iniciar:off"    },
          ]
        : [
            { label: "🗓️ Padrões prontos (!agendar)", id: "agd_iniciar:agendar" },
            { label: "🔒 Configurar fechamento",       id: "agd_iniciar:fechar"  },
            { label: "🔓 Configurar abertura",          id: "agd_iniciar:abrir"  },
          ];

      setSess(ctx.jid, ctx.autorNumber, {
        etapa: "iniciar",
        _exp: () => ctx.reply(__rmd_wrap("⏱️ Sessão expirada.")).catch(() => {}),
      });

      await enviarOpcoes(ctx, {
        corpo: resumo
          ? resumo + "\n\nO que deseja fazer?"
          : "📅 *AGENDA DO GRUPO*\n\nNenhum agendamento. O que deseja fazer?",
        opcoes,
      });
    },
  },
];

// interceptor extra para tratar o menu inicial do !agendagp com padrões
const _interceptBase = interceptarAgendaGp;
async function interceptarAgendaGpCompleto(ctx) {
  const sess = getSess(ctx.jid, ctx.autorNumber);
  if (!sess) return false;

  const txt  = (ctx.texto || ctx.body || "").trim();
  const txLo = _normalizarTexto(txt, sess.etapa).toLowerCase();

  if (sess.etapa === "iniciar" && txLo === "agd_iniciar:agendar") {
    delSess(ctx.jid);
    await menuPadroesFechar(ctx);
    return true;
  }

  // Normaliza ctx.texto antes de passar pro base
  if (txLo !== txt.toLowerCase()) ctx.texto = _normalizarTexto(txt, sess.etapa);
  return _interceptBase(ctx);
}

export { interceptarAgendaGpCompleto as interceptarAgendaGp };
