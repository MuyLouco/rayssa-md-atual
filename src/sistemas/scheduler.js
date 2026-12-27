import { logger } from "../ferramentas/logger.js";
import { getAniversariantes, todosAniversarios, addAniversarioGp, gruposAtivos as aniverGrupos, jaEnviou as aniverJa, marcarEnviado as aniverMark, salvarTema, getTema, limparTema, listarTemas, testesAniversarioVencidos, removerTesteAniversario, salvarTemaTesteAniversario, getTemaTesteAniversario, limparTemaTesteAniversario } from "./aniversario.js";
import { getGroupMeta } from "../ajudantes/group_meta_cache.js";
import { resolverJidParticipante } from "../ajudantes/grupo_helpers.js";
import { extractNumber, getParticipantId } from "../ferramentas/utils.js";
import { horariosAtivosPorMinuto, MENSAGENS, jaEnviou as fogJa, marcar as fogMark, ativoRecentemente as fogAtivoRecente } from "./foguinho.js";
import { montarResumo, snapshotEResetar, jaEnviado as resJa, marcarEnviado as resMark, semanaKey } from "./resumo.js";
import { toJid } from "../ferramentas/utils.js";
import { box } from "./box.js";
import { tickAluguel, delAluguel, getAluguel, formatarTempo } from "./aluguel.js";
import { getAgendamentosDoMinuto } from "./agendagp.js";
import { tickPagamento } from "./pagamento.js";
import { getAllAutoAfkConfigs, getAfk, setAfk, rmAutoAfkConfig } from "./afk.js";
import { iniciar as iniciarCopajogo, carregarGruposAtivos as carregarGruposCopa } from "./copajogo.js";
import { getConfig } from "../banco/db.js";
import { listAluguel } from "./aluguel.js";
import { db } from "../banco/db.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — sistemas/scheduler.js  v2.0              \\
//   Loop único por minuto que dispara:                    \\
//     • Aniversários (00:05) com tema por grupo           \\
//     • Restauro do nome após aniversário (fix multi-niver)\\
//     • Foguinho TikTok (09:00 / 16:00 / 21:00)           \\
//     • Resumo semanal (sexta 22:00) + reset              \\
//     • Aluguel: tick de expiração (a cada hora)          \\
// ════════════════════════════════════════════════════════ \\
















function partsSP(d = new Date()) {
  const f = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo", hour12: false,
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", weekday: "short",
  });
  const o = {};
  for (const p of f.formatToParts(d)) if (p.type !== "literal") o[p.type] = p.value;
  if (o.hour === "24") o.hour = "00";
  return o;
}

const DIA_MAP = { Sun:0, Mon:1, Tue:2, Wed:3, Thu:4, Fri:5, Sat:6 };

// Emojis/decorações por mês
const MES_EMOJI = ["🎉","💕","🌸","🌷","☀️","🌊","⭐","🌻","🍂","🎃","❄️","🎄"];
const MES_NOME  = ["Janeiro","Fevereiro","Março","Abril","Maio","Junho",
                   "Julho","Agosto","Setembro","Outubro","Novembro","Dezembro"];

// Group metadata normalmente NÃO traz pushName de todos os membros.
// O bot já salva pushName dos usuários na tabela users quando eles falam;
// usamos isso como fonte real para o nome do aniversário.
const _birthdayUserNameStmt = db.prepare(
  "SELECT name FROM users WHERE phone=? OR id=? LIMIT 1"
);

// Mensagens de parabéns detalhadas (rotacionam)
const MSGS_PARABENS = [
  (tags) => `🎂 *FELIZ ANIVERSÁRIO* 🎂\n\n🥳 *${tags}*\n\nQue esse dia seja repleto de alegria, abraços, bolos e muita celebração! Que o próximo ano traga novas conquistas, saúde e muito amor! 💫\n\n🩷 _Toda a galera do grupo tá mandando energia boa pra você!_`,
  (tags) => `🎉 *PARABÉNS, ${tags}!* 🎉\n\n✨ Mais um ano de vida pra celebrar! Que cada vela do bolo seja um desejo realizado e que você continue iluminando tudo por onde passa! 🌟\n\n🩷 _O grupo inteiro manda um abraço especial pra você hoje!_`,
  (tags) => `🌟 *HOJE É SEU DIA ESPECIAL!* 🌟\n\n🥂 *${tags}* — que a vida te presenteie com coisas tão incríveis quanto você é! Muita saúde, paz, amor e realizações! 🎂\n\n💫 _Parabéns de todo o grupo com muito carinho!_ 🩷`,
  (tags) => `🎊 *VIVA O ANIVERSARIANTE!* 🎊\n\n👑 *${tags}*, hoje é a sua hora de brilhar! Que esse novo ciclo seja cheio de bênçãos, conquistas e momentos que valem a pena guardar na memória! 🥳\n\n🩷 _Com muito amor, de todo o grupo pra você!_`,
];

function msgParabens(tags, idx) {
  const fn = MSGS_PARABENS[idx % MSGS_PARABENS.length];
  return fn(tags);
}


function participantNumbers(p) {
  const vals = [p?.id, p?.phoneNumber, p?.lid, getParticipantId(p)];
  return vals.map(v => String(v || "").split("@")[0].split(":")[0].replace(/\D/g, "")).filter(Boolean);
}

function participantMentionJid(number, groupMeta) {
  const wanted = String(number || "");
  for (const p of groupMeta?.participants || []) {
    if (!participantNumbers(p).includes(wanted)) continue;
    if (p.phoneNumber?.includes("@s.whatsapp.net")) return p.phoneNumber.split(":")[0];
    if (p.id?.includes("@s.whatsapp.net")) return p.id.split(":")[0];
    if (p.id?.includes("@lid")) return p.id.split(":")[0];
  }
  return toJid(wanted);
}

function cleanPersonName(value) {
  const s = String(value || "").replace(/\s+/g, " ").trim();
  if (!s) return null;
  // Evita usar JID/número puro como "nome".
  if (/^\+?\d{8,20}$/.test(s) || /@(s\.whatsapp\.net|lid)$/i.test(s)) return null;
  return s.slice(0, 45);
}

function participantByNumber(number, groupMeta) {
  const wanted = String(number || "");
  return (groupMeta?.participants || []).find(
    (p) => participantNumbers(p).includes(wanted)
  ) || null;
}

function participantFriendlyName(conn, number, groupMeta, forcedName = null) {
  // #niverteste guarda o nome exatamente como foi exibido na @menção.
  const forçado = cleanPersonName(forcedName);
  if (forçado) return forçado;

  const p = participantByNumber(number, groupMeta);
  const phoneJid = `${String(number)}@s.whatsapp.net`;
  const ids = [
    p?.id,
    p?.lid,
    p?.phoneNumber,
    phoneJid,
  ].filter(Boolean);

  const candidatos = [
    p?.notify, p?.name, p?.verifiedName, p?.pushName,
    p?.shortName, p?.displayName, p?.subject, p?.vname,
    p?.contact?.name, p?.contact?.notify,
  ];

  for (const jid of ids) {
    const c = conn?.contacts?.[jid];
    candidatos.push(
      c?.name, c?.notify, c?.verifiedName, c?.pushName,
      c?.shortName, c?.displayName
    );
  }

  // Fonte importante para grupos LID: pushName salvo pelo próprio bot quando
  // a pessoa já falou alguma vez. GroupMetadata não costuma trazer esse nome.
  try {
    const u = _birthdayUserNameStmt.get(String(number), String(number));
    candidatos.push(u?.name);
  } catch {}

  for (const value of candidatos) {
    const nome = cleanPersonName(value);
    if (nome) return nome;
  }

  // Só chega aqui se o bot realmente nunca viu o nome da pessoa.
  return null;
}

function allGroupMentionJids(groupMeta) {
  // Mesma estratégia do #cita: todos entram em "mentions", mas só os
  // aniversariantes aparecem como @ no texto.
  const out = [];
  for (const p of groupMeta?.participants || []) {
    let jid = null;
    if (typeof p === "string") jid = p;
    else jid = p?.id || resolverJidParticipante(p);

    if (typeof jid === "string" && jid.includes("@") && !out.includes(jid)) {
      out.push(jid);
    }
  }
  return out;
}

function birthdaySubject(conn, aniversariantes, groupMeta, forcedName = null) {
  const nomes = aniversariantes
    .map((a, i) => participantFriendlyName(conn, a.number, groupMeta, i === 0 ? forcedName : null))
    .filter(Boolean);

  if (nomes.length === 1) return `🎉 Parabéns ${nomes[0]} 🎂`.slice(0, 100);
  if (nomes.length === 2) return `🎉 Parabéns ${nomes[0]} & ${nomes[1]} 🎂`.slice(0, 100);
  if (nomes.length > 2) return `🎉 Parabéns ${nomes.slice(0, 2).join(", ")} +${nomes.length - 2} 🎂`.slice(0, 100);

  // Nunca mais coloca "Aniversariante" como se fosse nome.
  return "🎉 Parabéns! 🎂";
}

async function executarAniversarios(conn, { ymd, dia, mes, gruposAlvo = null, modoTeste = false } = {}) {
  if (!conn) return { grupos: 0, enviados: 0, aniversariantes: 0 };
  const grupos = Array.isArray(gruposAlvo) && gruposAlvo.length ? gruposAlvo : aniverGrupos();
  let gruposOk = 0, enviados = 0, aniversariantesTotal = 0;

  for (const jid of grupos) {
    let groupMeta;
    try { groupMeta = await getGroupMeta(conn, jid); } catch { continue; }

    // Sincronização de segurança em TEMPO REAL:
    // se o vínculo aniversario_gp estiver ausente/desatualizado, reconstrói usando
    // os participantes atuais (incluindo phoneNumber em grupos LID).
    const numerosNoGrupo = new Set(
      (groupMeta?.participants || []).flatMap(participantNumbers)
    );
    try {
      const globais = todosAniversarios();
      for (const a of globais) {
        if (numerosNoGrupo.has(String(a.number))) addAniversarioGp(a.number, jid);
      }
    } catch (e) {
      logger.warn?.(`[ANIVER sync] ${jid}: ${e.message}`);
    }

    const aniversariantes = getAniversariantes(jid, ymd);
    if (!aniversariantes.length) {
      logger.info?.(`[ANIVER] ${jid}: nenhum aniversariante em ${ymd}`);
      continue;
    }

    // Em grupos com LID, p.id pode ser @lid e o número real fica em p.phoneNumber.
    const noGrupo = aniversariantes.filter(a => numerosNoGrupo.has(String(a.number)));
    if (!noGrupo.length) {
      logger.warn?.(`[ANIVER] ${jid}: ${aniversariantes.length} cadastrado(s) para hoje, mas nenhum localizado entre os membros atuais.`);
      continue;
    }

    const novos = modoTeste ? noGrupo : noGrupo.filter(a => !aniverJa(a.number, jid, ymd));
    if (!novos.length) {
      logger.info?.(`[ANIVER] ${jid}: parabéns de ${ymd} já enviados (${noGrupo.length}).`);
      continue;
    }

    const aniversariantesJids = novos.map(a => participantMentionJid(a.number, groupMeta));
    const todosJids = allGroupMentionJids(groupMeta);
    for (const jidAlvo of aniversariantesJids) {
      if (jidAlvo && !todosJids.includes(jidAlvo)) todosJids.push(jidAlvo);
    }
    // Só aniversariantes ficam visíveis no texto. O restante do grupo é citado
    // silenciosamente pelo array mentions, igual ao #cita.
    const tags = novos.map(a => `@${a.number}`);

    const temaAtual = getTema(jid);
    const nomeAtual = groupMeta?.subject || "";
    if (!temaAtual || temaAtual.ymd_ativo !== ymd) {
      if (nomeAtual) salvarTema(jid, nomeAtual, ymd);
    }

    const nomeAniver = birthdaySubject(conn, novos, groupMeta);

    try { await conn.groupUpdateSubject(jid, nomeAniver); } catch {}

    const tagStr = tags.join(" ");
    const txtParabens = (modoTeste ? "🧪 *TESTE DO SISTEMA DE ANIVERSÁRIO*\n\n" : "") +
      msgParabens(tagStr, Math.floor(Math.random() * MSGS_PARABENS.length));

    try {
      await conn.sendMessage(jid, { text: txtParabens, mentions: todosJids });
      if (!modoTeste) for (const n of novos) aniverMark(n.number, jid, ymd);
      gruposOk++;
      enviados++;
      aniversariantesTotal += novos.length;
      logger.info?.(`[ANIVER] enviado em ${jid}: ${novos.map(n => n.number).join(", ")} • ${ymd}`);
    } catch (e) { logger.warn?.(`[ANIVER msg] ${jid}: ${e.message}`); }
  }

  return { grupos: gruposOk, enviados, aniversariantes: aniversariantesTotal };
}

function parseNiverTesteObs(obs) {
  const m = /^niverteste\|([^|]+)\|(\d{8,20})(?:\|([^|]+))?$/i.exec(String(obs || "").trim());
  if (!m) return null;

  let displayName = null;
  if (m[3]) {
    try { displayName = Buffer.from(m[3], "base64url").toString("utf8"); }
    catch {}
  }

  return {
    eventKey: `niverteste:${m[1]}`,
    number: m[2],
    displayName: cleanPersonName(displayName),
  };
}

async function executarNiverTestePessoa(conn, groupJid, number, eventKey, displayName = null) {
  if (!conn || !groupJid || !number || !eventKey) return false;

  let meta;
  try { meta = await getGroupMeta(conn, groupJid); }
  catch (e) {
    logger.warn?.(`[NIVERTESTE] metadata ${groupJid}: ${e.message}`);
    return false;
  }

  const participante = (meta?.participants || []).find(
    (p) => participantNumbers(p).includes(String(number))
  );

  if (!participante) {
    logger.warn?.(`[NIVERTESTE] ${number} não está mais em ${groupJid}`);
    try {
      await conn.sendMessage(groupJid, {
        text: `🧪 O teste de aniversário de @${number} não iniciou porque a pessoa não está mais no grupo.`,
        mentions: [toJid(number)],
      });
    } catch {}
    return false;
  }

  // Tema do teste é separado do tema do aniversário real. Assim um teste feito
  // durante um aniversário verdadeiro volta exatamente ao nome que havia antes.
  const nomeOriginal = meta?.subject || "";
  salvarTemaTesteAniversario(eventKey, groupJid, nomeOriginal);

  const mentionJid = participantMentionJid(number, meta);
  const nomePessoa = participantFriendlyName(conn, number, meta, displayName);
  const tema = birthdaySubject(conn, [{ number }], meta, nomePessoa);

  try { await conn.groupUpdateSubject(groupJid, tema); }
  catch (e) { logger.warn?.(`[NIVERTESTE] tema start: ${e.message}`); }

  const texto =
    `🧪 *TESTE DO EVENTO DE ANIVERSÁRIO*\n\n` +
    `🎉 Hoje é aniversário de *@${number}*!\n\n` +
    msgParabens(`@${number}`, Math.floor(Math.random() * MSGS_PARABENS.length));

  const mencoesSilenciosas = allGroupMentionJids(meta);
  if (mentionJid && !mencoesSilenciosas.includes(mentionJid)) {
    mencoesSilenciosas.push(mentionJid);
  }

  await conn.sendMessage(groupJid, {
    text: texto,
    mentions: mencoesSilenciosas,
  });

  logger.info?.(`[NIVERTESTE] iniciado • ${groupJid} • ${number} • ${eventKey}`);
  return true;
}

async function finalizarNiverTestePessoa(conn, groupJid, eventKey) {
  if (!conn || !groupJid || !eventKey) return false;
  const salvo = getTemaTesteAniversario(eventKey);
  if (!salvo) {
    logger.warn?.(`[NIVERTESTE] tema original não encontrado • ${eventKey}`);
    return false;
  }

  try {
    await conn.groupUpdateSubject(groupJid, salvo.nome_original);
  } catch (e) {
    logger.warn?.(`[NIVERTESTE] tema end: ${e.message}`);
    return false;
  } finally {
    limparTemaTesteAniversario(eventKey);
  }

  logger.info?.(`[NIVERTESTE] finalizado • ${groupJid} • ${eventKey}`);
  return true;
}


async function restaurarTemasAniversario(conn, ymd, somenteGrupos = null) {
  if (!conn) return 0;
  const filtro = Array.isArray(somenteGrupos) && somenteGrupos.length ? new Set(somenteGrupos) : null;
  let ok = 0;
  const temas = listarTemas();
  for (const t of temas) {
    if (filtro && !filtro.has(t.group_jid)) continue;
    if (!filtro && t.ymd_ativo === ymd) continue;
    try { await conn.groupUpdateSubject(t.group_jid, t.nome_original); } catch {}
    limparTema(t.group_jid);
    ok++;
  }
  return ok;
}

let _started = false;
let _aniverProcessadoYmd = null;
let _aniverRestauroYmd = null;

// Agenda o próximo tick para a virada exata do próximo minuto (± latência do event loop)
function _agendar(fn) {
  const agora = Date.now();
  const msAteProxMin = 60_000 - (agora % 60_000);
  setTimeout(fn, msAteProxMin).unref?.();
}

function start(getConn) {
  if (_started) return;
  _started = true;

  // ── COPA JOGO: iniciar polling automático de gols ──
  try {
    const gruposSalvos = carregarGruposCopa();
    iniciarCopajogo(getConn, gruposSalvos);
  } catch (e) {
    logger.warn?.(`[COPAJOGO] Erro ao iniciar: ${e.message}`);
  }

  async function tick() {
    // Agenda o próximo ANTES de executar — não acumula atraso
    _agendar(tick);

    try {
      const conn = getConn?.();
      const now  = new Date();
      const sp   = partsSP(now);
      const hora    = Number(sp.hour);
      const minuto  = Number(sp.minute);
      const dia     = Number(sp.day);
      const mes     = Number(sp.month);
      const dow     = DIA_MAP[sp.weekday] ?? -1;
      const ymd     = `${sp.year}-${sp.month}-${sp.day}`;
      const wk      = semanaKey();


      // ── PAGAMENTO PIX: tick a cada minuto ──
      try { await tickPagamento(); } catch { /* ignora */ }

      // ── AUTO AFK POR INATIVIDADE: tick a cada minuto ┣━━━━━━━━━━━━━━
      try {
        const configs = getAllAutoAfkConfigs();
        const agora   = Date.now();
        for (const cfg of configs) {
          if (getAfk(cfg.number)) continue;
          if (agora - cfg.last_seen >= cfg.timeout_ms) {
            setAfk(cfg.number, "", null);
          }
        }
      } catch (e) { logger.error?.(`[SCHED] autoafk tick: ${e.message}`); }

      // ── ALUGUEL: tick a cada hora (minuto 0) ┣━━━━━━━━━━━━━━
      if (minuto === 0) {
        try {
          const expirados = tickAluguel();
          for (const jid of expirados) {
            const r = getAluguel(jid);
            if (conn) {
              try {
                await conn.sendMessage(jid, {
                  text: box("⏰ ALUGUEL EXPIRADO", [
                    `O aluguel deste grupo encerrou.`,
                    ``,
                    `Use *!alugar* ou fale com o dono para renovar.`,
                  ]),
                });
              } catch { }
              try { await conn.groupLeave(jid); } catch {}
              try { delAluguel(jid); } catch {}
            }
          }

          if (conn) {
            
            for (const r of listAluguel()) {
              if (r.horas === 24) {
                try {
                  await conn.sendMessage(r.group_jid, {
                    text: box("⚠️ ALUGUEL EXPIRANDO", [
                      `Atenção! O aluguel deste grupo expira em *24 horas*.`,
                      ``,
                      `Renove agora para não perder acesso ao bot.`,
                      `Use *!alugar* ou fale com o dono.`,
                    ]),
                  });
                } catch { }
              }
            }
          }
        } catch (e) {
          logger.warn?.(`[ALUGUEL TICK] ${e.message}`);
        }
      }

      // ── ANIVERSÁRIOS ─────────────────────────────────────────────
      // Antes dependia de o bot estar online EXATAMENTE às 00:05.
      // Agora, a partir de 00:05, processa uma vez por dia. Se o bot ligar
      // às 08:00/14:00, faz catch-up na primeira virada de minuto.
      const passouHorarioAniver = hora > 0 || (hora === 0 && minuto >= 5);
      if (passouHorarioAniver && _aniverProcessadoYmd !== ymd) {
        try {
          const r = await executarAniversarios(conn, { ymd, dia, mes });
          _aniverProcessadoYmd = ymd;
          logger.info?.(`[ANIVER] ciclo diário ${ymd}: grupos=${r.grupos} enviados=${r.enviados} aniversariantes=${r.aniversariantes}`);
        } catch (e) {
          // Não marca como processado: tenta novamente no próximo minuto.
          logger.warn?.(`[ANIVER bloco] ${e.message}`);
        }
      }

      // Testes agendados: start envia agora sem gravar anti-duplicata; end restaura tema.
      try {
        const jobs = testesAniversarioVencidos(Date.now());
        for (const job of jobs) {
          try {
            const testePessoa = parseNiverTesteObs(job.obs);

            if (testePessoa) {
              if (job.tipo === "end") {
                await finalizarNiverTestePessoa(conn, job.group_jid, testePessoa.eventKey);
              } else {
                await executarNiverTestePessoa(
                  conn,
                  job.group_jid,
                  testePessoa.number,
                  testePessoa.eventKey,
                  testePessoa.displayName
                );
              }
            } else if (job.tipo === "end") {
              await restaurarTemasAniversario(conn, ymd, [job.group_jid]);
            } else {
              const jobYmd = job.ymd || ymd;
              const [, jm, jd] = jobYmd.split("-").map(Number);
              await executarAniversarios(conn, {
                ymd: jobYmd,
                dia: jd || dia,
                mes: jm || mes,
                gruposAlvo: [job.group_jid],
                modoTeste: true
              });
            }
          } catch (e) { logger.warn?.(`[ANIVER teste] ${job.id}: ${e.message}`); }
          finally { try { removerTesteAniversario(job.id); } catch {} }
        }
      } catch (e) { logger.warn?.(`[ANIVER testes due] ${e.message}`); }

      // ── RESTAURAR TEMA ───────────────────────────────────────────
      // Limpa tema antigo uma vez por dia, mesmo se o bot ficou offline no
      // horário antigo de 23:55. Temas do próprio ymd são preservados.
      if (_aniverRestauroYmd !== ymd) {
        try {
          const n = await restaurarTemasAniversario(conn, ymd);
          _aniverRestauroYmd = ymd;
          if (n) logger.info?.(`[ANIVER] ${n} tema(s) antigo(s) restaurado(s).`);
        } catch (e) {
          logger.warn?.(`[ANIVER restauro] ${e.message}`);
        }
      }

      // ── FOGUINHO ── horários por grupo + anti-spam por atividade
      {
        const grupos = horariosAtivosPorMinuto(hora, minuto);
        if (grupos.length) {
          const key = `${ymd} ${String(hora).padStart(2,"0")}:${String(minuto).padStart(2,"0")}`;
          for (const jid of grupos) {
            if (fogJa(jid, key)) continue;
            if (fogAtivoRecente(jid)) { fogMark(jid, key); continue; }
            const msg = MENSAGENS[Math.floor(Math.random() * MENSAGENS.length)];
            try { await conn.sendMessage(jid, { text: msg }); fogMark(jid, key); }
            catch (e) { logger.warn?.(`[FOG] ${jid}: ${e.message}`); }
          }
        }
      }

      // ── AGENDA GP: fechar/abrir grupo automaticamente ┣━━━━━━━━━━━━━━
      try {
        const { fechar, abrir } = getAgendamentosDoMinuto(hora, minuto, dow);

        for (const jid of fechar) {
          try {
            await conn.groupSettingUpdate(jid, "announcement"); // somente adm fala
            await conn.sendMessage(jid, {
              text:
                "🔒 *Grupo fechado automaticamente.*\n" +
                "├› Somente administradores podem enviar mensagens.\n" +
                "╰› _© Muylouco Labs · Rayssa MD 🩷_",
            });
          } catch (e) { logger.warn?.(`[AGENDAGP fechar] ${jid}: ${e.message}`); }
        }

        for (const jid of abrir) {
          try {
            await conn.groupSettingUpdate(jid, "not_announcement"); // todos podem falar
            await conn.sendMessage(jid, {
              text:
                "🔓 *Grupo aberto automaticamente.*\n" +
                "├› Todos podem enviar mensagens.\n" +
                "╰› _© Muylouco Labs · Rayssa MD 🩷_",
            });
          } catch (e) { logger.warn?.(`[AGENDAGP abrir] ${jid}: ${e.message}`); }
        }
      } catch (e) {
        logger.warn?.(`[AGENDAGP tick] ${e.message}`);
      }

      // ── RESUMO SEMANAL: sexta-feira 22:00 ──
      if (dow === 5 && hora === 22 && minuto === 0) {
        
        const grupos = db.prepare(`SELECT DISTINCT group_jid FROM activity`).all().map(r => r.group_jid);
        for (const jid of grupos) {
          if (resJa(jid, wk)) continue;
          const r = montarResumo(jid);
          const linhas = [];
          linhas.push("╭━━━ 📊 𝐑𝐄𝐒𝐔𝐌𝐎 𝐒𝐄𝐌𝐀𝐍𝐀𝐋");
          linhas.push("├› 🗓️ Semana encerrada");
          linhas.push("├› 📍 sexta-feira • 22:00");
          linhas.push("┣━━━━━━━━━━━━━━");
          linhas.push("├› 💬 Mensagens no grupo:");
          linhas.push(`├› ➤ ${r.msgs.toLocaleString("pt-BR")}`);
          if (r.pctMsgs) linhas.push(`├› 📈 ${r.pctMsgs} vs semana passada`);
          linhas.push("┣━━━━━━━━━━━━━━");
          linhas.push("├› ⚡ Comandos utilizados:");
          linhas.push(`├› ➤ ${r.cmds.toLocaleString("pt-BR")}`);
          if (r.pctCmds) linhas.push(`├› 📈 ${r.pctCmds} de uso`);
          if (r.topInfo) {
            linhas.push("┣━━━━━━━━━━━━━━");
            linhas.push("├› 👑 Mais ativo da semana:");
            linhas.push(`├› ➤ @${r.topInfo.numero}`);
            linhas.push(`├› 💬 Mensagens: ${r.topInfo.msg.toLocaleString("pt-BR")}`);
            linhas.push(`├› ⚡ Comandos: ${r.topInfo.cmd.toLocaleString("pt-BR")}`);
            linhas.push(`├› 📊 Total: ${r.topInfo.total.toLocaleString("pt-BR")}`);
          }
          linhas.push("┣━━━━━━━━━━━━━━");
          linhas.push("├› 🔥 Horário mais ativo:");
          linhas.push(`├› ➤ ${r.horarioAtivo}`);
          linhas.push("┣━━━━━━━━━━━━━━");
          linhas.push(`├› 🩷 grupo ficou ${r.subiu ? "MAIS" : "MENOS"} ativo essa semana`);
          linhas.push("╰› _© Muylouco Labs · Rayssa MD 🩷_");

          try {
            await conn.sendMessage(jid, {
              text: linhas.join("\n"),
              mentions: r.topInfo ? [toJid(r.topInfo.numero)] : [],
            });
            resMark(jid, wk);
            snapshotEResetar(jid);
          } catch (e) { logger.warn?.(`[RESUMO] ${jid}: ${e.message}`); }
        }
      }
    } catch (e) {
      logger.error?.(`[SCHED] ${e.message}`);
    }
  }

  // Dispara o primeiro tick na próxima virada de minuto
  _agendar(tick);
}

export { start, executarAniversarios, restaurarTemasAniversario, executarNiverTestePessoa, finalizarNiverTestePessoa };
