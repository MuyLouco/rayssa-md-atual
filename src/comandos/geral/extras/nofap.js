import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { enviarBotoes, btn } from "../../../ajudantes/botoes.js";
import {
  NOFAP_START_AT,
  NOFAP_END_AT,
  getNofap,
  iniciarNofap,
  perderNofap,
  segundosDaRun,
  formatarSequencia,
  patentePorSegundos,
  vincularGrupoNofap,
} from "../../../sistemas/nofap.js";

const TZ = "America/Sao_Paulo";

function dataBR(ts, comHora = false) {
  return new Intl.DateTimeFormat("pt-BR", {
    timeZone: TZ,
    day: "2-digit",
    month: "2-digit",
    ...(comHora ? { hour: "2-digit", minute: "2-digit", hour12: false } : {}),
  }).format(new Date(ts));
}

function nomeSeguro(ctx, row) {
  return String(row?.nome || ctx.autorNome || `@${ctx.autorNumber || "participante"}`).trim().slice(0, 80);
}

function statusTexto(row, ctx, now = Date.now()) {
  const nome = nomeSeguro(ctx, row);
  const seg = segundosDaRun(row, now);
  const patente = patentePorSegundos(seg);

  if (row.status === "scheduled") {
    return (
      `╭━━━ 🔥 *NOFAP SETEMBRO*\n` +
      `├› 👤 *${nome}*\n` +
      `├› ✅ Inscrição confirmada\n` +
      `├› ⏰ Início: *${dataBR(row.start_at, true)}*\n` +
      `├› 🏁 Fim: *30/09 • 23:59*\n` +
      `╰› ${patente.emoji} Patente: *${patente.nome}*`
    );
  }

  if (row.status === "lost") {
    return (
      `╭━━━ 🔥 *NOFAP SETEMBRO*\n` +
      `├› 👤 *${nome}*\n` +
      `├› ❌ Status: *Encerrado*\n` +
      `├› 📅 Sequência final: *${formatarSequencia(seg)}*\n` +
      `╰› ${patente.emoji} Patente: *${patente.nome}*`
    );
  }

  if (row.status === "completed") {
    return (
      `╭━━━ 👑 *NOFAP SETEMBRO — CONCLUÍDO*\n` +
      `├› 👤 *${nome}*\n` +
      `├› ✅ Desafio concluído\n` +
      `├› 📅 Sequência: *${formatarSequencia(seg)}*\n` +
      `╰› ${patente.emoji} Patente final: *${patente.nome}*`
    );
  }

  const prox = patente.proxima;
  return (
    `╭━━━ 🔥 *NOFAP SETEMBRO*\n` +
    `├› 👤 *${nome}*\n` +
    `├› ✅ Status: *Na ativa*\n` +
    `├› 📅 Sequência: *${formatarSequencia(seg)}*\n` +
    `├› ${patente.emoji} Patente: *${patente.nome}*\n` +
    (prox ? `├› 🎯 Próxima: *${prox.nome}* • ${prox.dias}º dia\n` : "") +
    `╰› 🏁 Termina: *30/09 • 23:59*\n\n` +
    `_Continua firme. Um dia de cada vez._`
  );
}

async function enviarStatus(ctx, row) {
  const txt = statusTexto(row, ctx);
  if (row.status === "active") {
    try {
      return await enviarBotoes(ctx, {
        body: __rmd_wrap(txt),
        footer: "Rayssa MD • NoFap Setembro",
        botoes: [btn.quick("❌ PERDI", `${ctx.prefixo}nofap perdi`)],
      });
    } catch {}
  }
  return ctx.reply(__rmd_wrap(txt));
}

export default {
  nome: "nofap",
  aliases: ["no-fap", "nofapseptember", "nofapsetembro"],
  executar: async (ctx) => {
    const acao = String(ctx.args?.[0] || "").toLowerCase();
    const numero = String(ctx.autorNumber || "").replace(/\D/g, "");
    const nome = String(ctx.autorNome || `@${numero}`).trim();
    const now = Date.now();

    if (!numero) return ctx.reply(__rmd_wrap("❌ Não consegui identificar seu número."));

    if (["iniciar", "start", "entrar"].includes(acao)) {
      const r = iniciarNofap(numero, nome, ctx.eGrupo ? ctx.jid : null, now);
      if (r.ok) return enviarStatus(ctx, r.row);
      if (r.code === "closed") {
        return ctx.reply(__rmd_wrap(
          `╭━━━ 🔥 *NOFAP SETEMBRO*\n` +
          `╰› O desafio terminou em *30/09 às 23:59*.`
        ));
      }
      if (r.row) return enviarStatus(ctx, r.row);
      return ctx.reply(__rmd_wrap("❌ Não foi possível realizar sua inscrição."));
    }

    if (["perdi", "desisti", "sair", "lose"].includes(acao)) {
      const r = perderNofap(numero, now);
      if (r.ok) return enviarStatus(ctx, r.row);
      if (r.code === "not_registered") return ctx.reply(__rmd_wrap("Você ainda não está participando do NoFap Setembro."));
      if (r.row) return enviarStatus(ctx, r.row);
      return ctx.reply(__rmd_wrap("❌ Não foi possível atualizar sua participação."));
    }

    let row = getNofap(numero, now);
    if (row && ctx.eGrupo) row = vincularGrupoNofap(numero, ctx.jid, now);
    if (row) return enviarStatus(ctx, row);

    if (now >= NOFAP_END_AT) {
      return ctx.reply(__rmd_wrap(
        `╭━━━ 🔥 *NOFAP SETEMBRO*\n` +
        `╰› As inscrições e o desafio de setembro já terminaram.`
      ));
    }

    const antesDaVirada = now < NOFAP_START_AT;
    const inicioTxt = antesDaVirada
      ? `├› ⏰ Sua sequência começa: *01/09 • 00:00*\n`
      : `├› ⏰ Sua sequência começa: *na hora do cadastro*\n`;
    const intro =
      `╭━━━ 🔥 *NOFAP SETEMBRO*\n` +
      `├› 👤 *${nome}*\n` +
      `├› 📅 Desafio: *até 30/09 • 23:59*\n` +
      inicioTxt +
      `╰› 🎖️ Evolua sua patente a cada dia completo`;

    try {
      return await enviarBotoes(ctx, {
        body: __rmd_wrap(intro),
        footer: "Rayssa MD • NoFap Setembro",
        botoes: [btn.quick("🔥 INICIAR", `${ctx.prefixo}nofap iniciar`)],
      });
    } catch {
      return ctx.reply(__rmd_wrap(intro + `\n\nUse *${ctx.prefixo}nofap iniciar*.`));
    }
  },
};
