import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";


// ════════════════════════════════════════════════════════ \\
//   !foguinho — explica e controla o sistema de foguinho   \\
//   • sem args  → painel explicativo + status              \\
//   • 1/0    → ativa / desativa neste grupo             \\
// ════════════════════════════════════════════════════════ \\
import {
  ativar, desativar, ehAtivo,
  listarHorarios, MAX_HORARIOS, JANELA_ATIVIDADE_MIN, HORARIOS_PADRAO, fmtHora,
} from "../../../sistemas/foguinho.js";

function painel(ctx, ativo, horarios) {
  const p = ctx.prefixo;
  const status = ativo ? "🟢 ativado" : "🔴 desativado";
  const linhasHor = horarios.length
    ? horarios.map(h => `├› ➤ ${h}`).join("\n")
    : `├› ➤ _nenhum (use ${p}foguinhohora HH:MM)_`;
  return [
    `╭━━━〔 🔥 *SISTEMA DE FOGUINHO* 〕━━━╮`,
    `┃`,
    `├› 🤔 Ainda não sabe como funciona`,
    `├› o sistema de foguinho?`,
    `┃`,
    `├› 💬 Esse sistema envia avisos`,
    `├› automáticos no grupo para lembrar`,
    `├› os membros de manter os foguinhos`,
    `├› do TikTok acesos diariamente.`,
    `┃`,
    `├› ⏰ Você pode definir horários`,
    `├› personalizados para os avisos.`,
    `├› (máx. ${MAX_HORARIOS} por grupo)`,
    `┃`,
    `├› 📌 Quando ativado, já vem com`,
    `├› horários padrão: ${HORARIOS_PADRAO.map(([h,m]) => fmtHora(h,m)).join(" • ")}`,
    `┃`,
    `├› 📊 *Status:* ${status}`,
    `├› ⏰ *Horários ativos:*`,
    linhasHor,
    `┃`,
    `├› ⚙️ *Comandos:*`,
    `├› ➤ ${p}foguinho 1`,
    `├› ➤ ${p}foguinho 0`,
    `├› ➤ ${p}foguinhohora 14:30`,
    `├› ➤ ${p}removerfoguinho 14:30`,
    `├› ➤ ${p}foguinhos`,
    `┃`,
    `├› 🧠 Avisos não são enviados se o`,
    `├› grupo teve atividade nos últimos`,
    `├› ${JANELA_ATIVIDADE_MIN} minutos (anti-spam).`,
    `┃`,
    `├› 👑 Apenas admins podem configurar.`,
    `┃`,
    `╰┣━━━━━━━━━━━━━━╯`,
  ].join("\n");
}

function msgAtivado(horarios) {
  const lista = horarios.map(h => `├› ➤ ${h}`).join("\n");
  return [
    `╭━━━〔 🔥 *FOGUINHO ATIVADO* 〕━━━╮`,
    `┃`,
    `├› 💬 Os avisos automáticos para`,
    `├› manter os foguinhos do TikTok`,
    `├› foram ativados neste grupo.`,
    `┃`,
    `├› ⏰ *Horários ativos:*`,
    lista,
    `┃`,
    `╰┣━━━━━━━━━━━━━━╯`,
  ].join("\n");
}

export default {
  nome: "foguinho",
  executar: async (ctx) => {
    if (!ctx.eGrupo) return ctx.reply(__rmd_wrap("⚠️ Este comando só pode ser usado em grupos."));
    const arg = (ctx.args[0] || "").toLowerCase();

    // sem args → painel (qualquer um pode ver)
    if (!arg) {
      return ctx.reply(__rmd_wrap(painel(ctx, ehAtivo(ctx.jid), listarHorarios(ctx.jid))));
    }

    // 1 / 0 → só admin
    if (!ctx.eDono && !ctx.eAdminBot && !ctx.eAdminGrupo) {
      return ctx.reply(__rmd_wrap("🛡️ Este comando é exclusivo para administradores."));
    }

    if (arg === "1") {
      ativar(ctx.jid);
      return ctx.reply(__rmd_wrap(msgAtivado(listarHorarios(ctx.jid))));
    }
    if (arg === "0") {
      desativar(ctx.jid);
      return ctx.reply(__rmd_wrap([
        `╭━━━〔 🔥 *FOGUINHO DESATIVADO* 〕━━━╮`,
        `┃`,
        `├› 💤 Os avisos foram desligados.`,
        `├› Os horários ficam salvos e voltam`,
        `├› ao reativar com *${ctx.prefixo}foguinho 1*.`,
        `┃`,
        `╰┣━━━━━━━━━━━━━━╯`,
      ].join("\n")));
    }

    return ctx.reply(__rmd_wrap(`🩷 use: *${ctx.prefixo}foguinho 1|off* — ou apenas *${ctx.prefixo}foguinho* para ver o painel.`));
  },
};
