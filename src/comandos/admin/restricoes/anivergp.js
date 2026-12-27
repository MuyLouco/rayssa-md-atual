import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { ativarGrupo, desativarGrupo, grupoAtivo, addAniversarioGp, getAniversariosDoGrupo, getAniversariantes, todosAniversarios, gruposAtivos } from "../../../sistemas/aniversario.js";
import { extractNumber, getParticipantId } from "../../../ferramentas/utils.js";
import { box } from "../../../sistemas/box.js";






// Ao ativar, sincroniza todos membros do grupo que já têm aniversário global
function numerosParticipante(p) {
  const candidatos = [
    p?.phoneNumber,
    p?.id,
    p?.lid,
    getParticipantId(p),
  ];
  const out = [];
  for (const v of candidatos) {
    const n = extractNumber(String(v || ""));
    if (n && n.length >= 8 && !out.includes(n)) out.push(n);
  }
  return out;
}

// Ao ativar, sincroniza membros atuais que já têm aniversário global.
// Compatível com grupos em addressingMode LID.
function syncGrupoCompleto(jid, meta) {
  if (!meta?.participants) return 0;
  const todos = todosAniversarios();
  const todosMap = new Map(todos.map(a => [String(a.number), a]));
  const numerosDoGrupo = new Set(
    meta.participants.flatMap(numerosParticipante)
  );
  let count = 0;
  for (const num of numerosDoGrupo) {
    if (todosMap.has(String(num))) {
      addAniversarioGp(String(num), jid);
      count++;
    }
  }
  return count;
}

function dataSP() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const o = {};
  for (const p of parts) if (p.type !== "literal") o[p.type] = p.value;
  return `${o.year}-${o.month}-${o.day}`;
}

export default {
  nome: "anivergp",
  aliases: ["aniversariogp", "ativarniver"],
  executar: async (ctx) => {
    if (!ctx.eGrupo) return ctx.reply(__rmd_wrap("🩷 use em um grupo."));
    const arg = (ctx.args[0] || "").toLowerCase();

    if (["status", "info", "ver"].includes(arg)) {
      let sincronizados = 0;
      let membros = 0;
      try {
        const meta = ctx.groupMeta || await ctx.conn.groupMetadata(ctx.jid).catch(() => null);
        membros = meta?.participants?.length || 0;
        sincronizados = syncGrupoCompleto(ctx.jid, meta);
      } catch {}
      const lista = getAniversariosDoGrupo(ctx.jid);
      const hoje = dataSP();
      const hojeLista = getAniversariantes(ctx.jid, hoje);
      return ctx.reply(__rmd_wrap(box("🎂 STATUS • ANIVERSÁRIOS", [
        `Sistema: ${grupoAtivo(ctx.jid) ? "🟢 ativo" : "🔴 desativado"}`,
        `👥 Membros lidos: *${membros}*`,
        `📋 Aniversários vinculados: *${lista.length}*`,
        `🔄 Sincronizados agora: *${sincronizados}*`,
        `🎉 Aniversariantes hoje: *${hojeLista.length}*`,
        ``,
        `📅 Data usada: *${hoje}* • São Paulo`,
        `⏰ Disparo: após 00:05, com recuperação automática se o bot estiver offline.`,
      ])));
    }

    if (arg === "0") {
      desativarGrupo(ctx.jid);
      return ctx.reply(__rmd_wrap(box("🎂 ANIVERSÁRIOS DESATIVADOS", [
        `📋 Mensagens de aniversário desativadas neste grupo.`,
        ``,
        `➤ Para reativar: ${ctx.prefixo}anivergp`,
      ])));
    }

    // Ativar
    ativarGrupo(ctx.jid);

    // Sincroniza membros atuais que já têm niver cadastrado
    let sincronizados = 0;
    try {
      const meta = ctx.groupMeta || await ctx.conn.groupMetadata(ctx.jid).catch(() => null);
      sincronizados = syncGrupoCompleto(ctx.jid, meta);
    } catch {}

    const totalNaLista = getAniversariosDoGrupo(ctx.jid).length;

    return ctx.reply(__rmd_wrap(box("🎂 ANIVERSÁRIOS ATIVADOS", [
      `✅ Sistema de aniversários ativado neste grupo!`,
      ``,
      `🥳 O que acontece:`,
      `• Bot envia parabéns a partir de 00:05`,
      `• Muda o nome do grupo no dia`,
      `• Se estiver offline no horário, recupera quando voltar`,
      `• Restaura o nome automaticamente`,
      ``,
      sincronizados ? `📋 *${sincronizados}* membros sincronizados.` : `📋 Lista ainda vazia.`,
      `➤ Total na lista: *${totalNaLista}*`,
      ``,
      `🔎 Diagnóstico: ${ctx.prefixo}anivergp status`,
      `🩷 Para desativar: ${ctx.prefixo}anivergp 0`,
    ])));
  },
};
