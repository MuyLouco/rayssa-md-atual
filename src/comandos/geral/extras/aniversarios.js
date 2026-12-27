import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { getAniversario, todosAniversarios, addAniversarioGp, fmtDM, grupoAtivo } from "../../../sistemas/aniversario.js";
import { extractNumber } from "../../../ferramentas/utils.js";
import { topo, SEP } from "../../../ajudantes/visual.js";
import { box } from "../../../sistemas/box.js";








const MES_SIGNO = ["♑️","♒️","♓️","♈️","♉️","♊️","♋️","♌️","♍️","♎️","♏️","♐️"];
const MES_NOME  = ["JANEIRO","FEVEREIRO","MARÇO","ABRIL","MAIO","JUNHO",
                   "JULHO","AGOSTO","SETEMBRO","OUTUBRO","NOVEMBRO","DEZEMBRO"];

// Extrai número de telefone real do participante, resolvendo modo LID
function extrairNumeroReal(p) {
  if (!p) return null;
  if (typeof p === "string") return extractNumber(p) || null;
  if (p.phoneNumber) {
    const n = extractNumber(p.phoneNumber);
    if (n && n.length >= 8) return n;
  }
  if (p.id && p.id.includes("@s.whatsapp.net")) {
    const n = extractNumber(p.id);
    if (n && n.length >= 8) return n;
  }
  if (p.id && !p.id.includes("@lid")) {
    const n = extractNumber(p.id);
    if (n && n.length >= 8) return n;
  }
  return extractNumber(p.id || p.lid || "") || null;
}

// ─── Emoji de status para cada aniversariante ────────────
// ✅ já passou  🎉 hoje  ⏳ ainda vai chegar
function _emojiStatus(dia, mes, hoje) {
  const m0 = hoje.getMonth() + 1;
  const d0 = hoje.getDate();
  if (mes === m0 && dia === d0) return "🎉";
  // passou: mês anterior, ou mesmo mês + dia anterior
  if (mes < m0 || (mes === m0 && dia < d0)) return "✅";
  return "⏳";
}

export default {
  nome: "aniversarios",
  aliases: ["aniversários","nivers","birthdays","listaniver"],
  soGrupo: true,
  executar: async (ctx) => {
    if (!grupoAtivo(ctx.jid)) {
      return ctx.reply(__rmd_wrap(box("🎂 SISTEMA INATIVO", [
        `O sistema de aniversários não está`,
        `ativado neste grupo.`,
        ``,
        `📌 Peça a um admin para ativar:`,
        `➤ ${ctx.prefixo}anivergp`,
      ])));
    }

    const meta = ctx.groupMeta;
    if (!meta?.participants?.length)
      return ctx.reply(__rmd_wrap("🩷 não consegui ler os membros do grupo."));

    // ─── Números reais dos membros PRESENTES no grupo ───
    const numerosDoGrupo = new Set(
      meta.participants.map(p => extrairNumeroReal(p)).filter(Boolean)
    );

    // ─── Mapa global: number → registro ───
    const globalMap = new Map(todosAniversarios().map(a => [a.number, a]));

    // ─── Sincroniza: membro presente com niver global → garante entry em aniversario_gp ───
    for (const num of numerosDoGrupo) {
      if (globalMap.has(num)) addAniversarioGp(num, ctx.jid);
    }

    // ─── Lista FINAL: somente quem está no global E está presente no grupo ───
    const todos = [...numerosDoGrupo]
      .map(n => globalMap.get(n))
      .filter(Boolean);

    if (!todos.length) {
      return ctx.reply(__rmd_wrap(
        topo("ANIVERSÁRIOS DO GRUPO", "🎂") + "\n" +
        "├› _Ninguém cadastrou ainda._\n" +
        `├› 🩷 cadastre: ${ctx.prefixo}aniversario DD/MM\n` +
        "╰› 🩷 Rayssa MD"
      ));
    }

    // Agrupa por mês
    const porMes = {};
    for (const a of todos) {
      if (!porMes[a.mes]) porMes[a.mes] = [];
      porMes[a.mes].push(a);
    }
    for (const m of Object.keys(porMes)) porMes[m].sort((a, b) => a.dia - b.dia);
    const mesesOrdenados = Object.keys(porMes).map(Number).sort((a, b) => a - b);

    // Status baseado no calendário de São Paulo, independente do timezone do servidor.
    const sp = new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit"
    }).formatToParts(new Date()).reduce((o, p) => (p.type !== "literal" && (o[p.type] = p.value), o), {});
    const hoje = new Date(Number(sp.year), Number(sp.month) - 1, Number(sp.day));
    const linhas = [];
    linhas.push(topo("ANIVERSÁRIOS DO GRUPO", "🎂"));
    linhas.push(`├› 📊 Total cadastrado: *${todos.length}*`);
    linhas.push(`├› 👥 Membros no grupo: *${meta.participants.length}*`);
    linhas.push("│");

    const mentions = [];

    for (const mes of mesesOrdenados) {
      linhas.push(`┣━━━ ${MES_SIGNO[mes - 1]} *${MES_NOME[mes - 1]}*`);
      for (const a of porMes[mes]) {
        mentions.push(`${a.number}@s.whatsapp.net`);
        const emoji = _emojiStatus(a.dia, a.mes, hoje);
        linhas.push(`├› ${emoji} 📅 *${fmtDM(a.dia, a.mes)}* — @${a.number} *(${a.number})*`);
      }
      linhas.push("│");
    }

    linhas.push(SEP);
    linhas.push(`├› 📝 Cadastrar: *${ctx.prefixo}aniversario DD/MM*`);
    linhas.push(`├› 🗑️ Remover: *${ctx.prefixo}aniversario remover*`);
    linhas.push("╰› 🩷 Rayssa MD");

    await ctx.conn.sendMessage(ctx.from, {
      text: linhas.join("\n"),
      mentions,
    }, { quoted: ctx.msg });
  },
};
