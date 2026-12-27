import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { agendarTesteAniversario, listarTestesAniversario } from "../../sistemas/aniversario.js";
import { extractNumber } from "../../ferramentas/utils.js";
import { box } from "../../sistemas/box.js";

const TZ = "America/Sao_Paulo";

function spParts(d = new Date()) {
  const f = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    hour12: false,
    year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit",
  });
  const o = {};
  for (const p of f.formatToParts(d)) {
    if (p.type !== "literal") o[p.type] = p.value;
  }
  if (o.hour === "24") o.hour = "00";
  return o;
}

function parseHm(raw) {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(raw || "").trim());
  if (!m) return null;
  return { h: Number(m[1]), m: Number(m[2]), text: `${String(m[1]).padStart(2,"0")}:${m[2]}` };
}

function addDaysYmd(year, month, day, days) {
  // Meio-dia UTC evita virada acidental por timezone durante soma de calendário.
  const d = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day) + days, 12, 0, 0));
  return {
    year: String(d.getUTCFullYear()),
    month: String(d.getUTCMonth() + 1).padStart(2, "0"),
    day: String(d.getUTCDate()).padStart(2, "0"),
  };
}

function timestampSP(ymd, hm) {
  return new Date(
    `${ymd.year}-${ymd.month}-${ymd.day}T${String(hm.h).padStart(2,"0")}:${String(hm.m).padStart(2,"0")}:00-03:00`
  ).getTime();
}

function ymdString(x) {
  return `${x.year}-${x.month}-${x.day}`;
}

async function resolverNumero(ctx) {
  const ci =
    ctx.msg?.message?.extendedTextMessage?.contextInfo ||
    ctx.msg?.message?.imageMessage?.contextInfo ||
    ctx.msg?.message?.videoMessage?.contextInfo ||
    {};

  const mencionado = ci.mentionedJid?.[0] || null;
  if (mencionado) {
    // Em grupos LID, a menção pode ser @lid. Mapeia para phoneNumber real.
    try {
      const meta = ctx.groupMeta || await ctx.conn.groupMetadata(ctx.jid);
      const p = (meta?.participants || []).find(x =>
        [x?.id, x?.lid, x?.phoneNumber].filter(Boolean).includes(mencionado)
      );
      const real = extractNumber(p?.phoneNumber || p?.id || p?.lid || "");
      if (real?.length >= 8) return real;
    } catch {}

    const n = extractNumber(mencionado);
    if (n?.length >= 8) return n;
  }

  // Também aceita resposta/citação quando o contexto disponibiliza participant.
  const citado = extractNumber(ci.participant || "");
  if (citado?.length >= 8) return citado;

  for (const a of ctx.args || []) {
    const n = extractNumber(a);
    if (n?.length >= 8) return n;
  }
  return null;
}

function acharFaixa(args = []) {
  for (const a of args) {
    const m = /^([0-2]?\d:[0-5]\d)\/([0-2]?\d:[0-5]\d)$/.exec(String(a || ""));
    if (m) return { inicioRaw: m[1], fimRaw: m[2] };
  }
  return null;
}

function nomeVisivelDaMencao(ctx, faixa) {
  const raw = String(ctx.texto || "").trim();

  // Ex.: "#niverteste @amanda jesus +13 03:43/03:45"
  // Pega exatamente o texto exibido entre @ e a faixa de horário.
  const posAt = raw.indexOf("@");
  const posHora = raw.lastIndexOf(`${faixa.inicioRaw}/${faixa.fimRaw}`);
  if (posAt >= 0 && posHora > posAt) {
    const nome = raw.slice(posAt + 1, posHora)
      .replace(/\s+/g, " ")
      .trim()
      .replace(/[|]/g, "");
    if (nome && !/^\+?\d{8,20}$/.test(nome)) return nome.slice(0, 45);
  }

  return null;
}

function encodeNomeObs(nome) {
  if (!nome) return "";
  return Buffer.from(String(nome), "utf8").toString("base64url");
}

function fmtData(ts) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: TZ,
    day: "2-digit", month: "2-digit",
  }).format(new Date(ts));
}

export default {
  nome: "niverteste",
  aliases: ["aniverteste", "testarniver"],
  categoria: "dono",
  soGrupo: true,

  executar: async (ctx) => {
    if (!ctx.eDono) {
      return ctx.reply(__rmd_wrap("🩷 Apenas o dono pode agendar um teste de aniversário."));
    }

    const faixa = acharFaixa(ctx.args);
    const numero = await resolverNumero(ctx);

    if (!numero || !faixa) {
      return ctx.reply(__rmd_wrap(box("🎂 NIVERTESTE", [
        `Agende um aniversário teste para uma pessoa do grupo.`,
        ``,
        `➤ ${ctx.prefixo}niverteste @pessoa 11:00/11:02`,
        ``,
        `⏰ Horário de São Paulo.`,
        `🌙 Se o horário final for anterior ao inicial,`,
        `   o evento termina no dia seguinte.`,
      ])));
    }

    const inicio = parseHm(faixa.inicioRaw);
    const fim = parseHm(faixa.fimRaw);
    if (!inicio || !fim) {
      return ctx.reply(__rmd_wrap("🩷 Horário inválido. Use HH:MM/HH:MM."));
    }

    // Evita dois testes de pessoa concorrentes no mesmo grupo.
    const existente = listarTestesAniversario().find(j =>
      j.group_jid === ctx.jid &&
      String(j.obs || "").startsWith("niverteste|") &&
      Number(j.due_at) > Date.now()
    );
    if (existente) {
      return ctx.reply(__rmd_wrap(
        `🎂 Já existe um *NiverTeste* agendado neste grupo. Aguarde ele terminar antes de criar outro.`
      ));
    }

    const agora = Date.now();
    const sp = spParts();
    let diaInicio = { year: sp.year, month: sp.month, day: sp.day };
    let inicioAt = timestampSP(diaInicio, inicio);

    // Se o começo informado já passou hoje, usa a próxima ocorrência: amanhã.
    if (inicioAt <= agora) {
      diaInicio = addDaysYmd(sp.year, sp.month, sp.day, 1);
      inicioAt = timestampSP(diaInicio, inicio);
    }

    // O fim é relativo ao dia do INÍCIO.
    // 23:58/00:03 ou 11:00/10:59 => fim no dia seguinte.
    const fimNoDiaSeguinte =
      fim.h < inicio.h || (fim.h === inicio.h && fim.m <= inicio.m);

    const diaFim = fimNoDiaSeguinte
      ? addDaysYmd(diaInicio.year, diaInicio.month, diaInicio.day, 1)
      : diaInicio;

    const fimAt = timestampSP(diaFim, fim);

    const eventId = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    const displayName = nomeVisivelDaMencao(ctx, faixa);
    const nomeEnc = encodeNomeObs(displayName);
    const obs = `niverteste|${eventId}|${numero}${nomeEnc ? `|${nomeEnc}` : ""}`;

    agendarTesteAniversario(ctx.jid, "start", inicioAt, ymdString(diaInicio), obs);
    agendarTesteAniversario(ctx.jid, "end", fimAt, ymdString(diaFim), obs);

    const inicioDiaTxt = fmtData(inicioAt);
    const fimDiaTxt = fmtData(fimAt);

    const linhas = [
      displayName ? `👤 @${displayName}` : `👤 @${numero}`,
      ``,
      `🟢 Início: *${inicio.text}* • ${inicioDiaTxt}`,
      `🔴 Fim: *${fim.text}* • ${fimDiaTxt}`,
      ``,
      `Ok, irei mandar um evento de aniversário teste às *${inicio.text}*`,
      `e ele irá terminar às *${fim.text}*.`,
    ];

    if (fimNoDiaSeguinte) {
      linhas.push(``, `🌙 O horário final é anterior/igual ao inicial, então o encerramento ficou para o *dia seguinte*.`);
    }

    return ctx.conn.sendMessage(
      ctx.jid,
      {
        text: __rmd_wrap(box("🎂 NIVERTESTE AGENDADO", linhas)),
        mentions: [ctx.msg?.message?.extendedTextMessage?.contextInfo?.mentionedJid?.[0]].filter(Boolean),
      },
      { quoted: ctx.msg }
    );
  },
};
