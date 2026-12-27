import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { delAluguel, getAluguel, listAluguel, getLastList, listAluguelClientes, listAluguelDono } from "../../../sistemas/aluguel.js";
import { extractNumber } from "../../../ferramentas/utils.js";
import { box } from "../../../sistemas/box.js";
import { formatarCliente } from "../../../ajudantes/numero_exib.js";


// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — dono/aluguel/delrent.js                   \\
//   delrent <index> usa a ÚLTIMA lista mostrada pelo       \\
//   listrent (clientes ou dono) para resolver o índice.    \\
//   Também aceita: número, JID, ID do grupo.               \\
// ════════════════════════════════════════════════════════ \\






function _ehJidUser(ctx) { return ctx.autorJid || ctx.from || ctx.jid; }

function resolverJid(raw, grupoAtual, userJid) {
  if (!raw) return grupoAtual;
  const t = String(raw).trim();

  // Índice numérico — usa última lista mostrada (clientes/dono); fallback global
  if (/^\d{1,3}$/.test(t)) {
    const idx  = parseInt(t, 10) - 1;
    const last = getLastList(userJid);
    if (last && last.items && idx >= 0 && idx < last.items.length) {
      return last.items[idx];
    }
    // fallback: lista global
    const todos = listAluguel();
    if (idx >= 0 && idx < todos.length) return todos[idx].group_jid;
    return null;
  }

  // c1 / d1 — escopo explícito
  const scoped = t.match(/^([cd])(\d{1,3})$/i);
  if (scoped) {
    const tipo = scoped[1].toLowerCase();
    const idx  = parseInt(scoped[2], 10) - 1;
    const lista = tipo === "c" ? listAluguelClientes() : listAluguelDono();
    if (idx >= 0 && idx < lista.length) return lista[idx].group_jid;
    return null;
  }

  if (t.includes("@g.us")) return t;
  if (/^\d{5,}-\d{10,}$/.test(t)) return `${t}@g.us`;
  if (t.includes("chat.whatsapp.com")) return grupoAtual;

  const num = extractNumber(t);
  if (num && num.length >= 8) {
    const achado = listAluguel().find(r => r.cliente && extractNumber(r.cliente) === num);
    if (achado) return achado.group_jid;
    return null;
  }
  return grupoAtual;
}

export default {
  nome: "delrent",
  aliases: ["rmrent", "delaluguel"],
  apenasDono: true,

  executar: async (ctx) => {
    if (!ctx.eDono) return ctx.reply(__rmd_wrap("👑 Este comando é exclusivo do meu dono."));

    const { args, jid: grupoAtual, conn } = ctx;
    const userJid = _ehJidUser(ctx);
    const rawAlvo = args[0] || null;
    const targetJid = resolverJid(rawAlvo, grupoAtual, userJid);

    if (!targetJid) {
      return ctx.reply(__rmd_wrap(
        box("🩷 DELRENT — COMO USAR", [
          `Por índice:  !delrent 1   (usa a última lista)`,
          `Escopo:      !delrent c1  / !delrent d1`,
          `Número:      !delrent 5511...`,
          `ID grupo:    !delrent 1234567890-1234`,
          ``,
          `Use !listrent para ver os índices.`,
        ])
      ));
    }

    const atual = getAluguel(targetJid);
    if (!atual) return ctx.reply(__rmd_wrap("🩷 Este grupo não possui aluguel registrado."));

    try {
      await conn.sendMessage(targetJid, {
        text:
          `╭── 🩷 *RAYSSA MD* ┣━━━━━━━━━━━━━━╮\n` +
          `┃\n` +
          `├› O aluguel deste grupo foi\n` +
          `├› *encerrado* pelo dono.\n` +
          `┃\n` +
          `├› Use *!alugar* para renovar.\n` +
          `┃\n` +
          `╰┣━━━━━━━━━━━━━━╯`,
      });
    } catch {}

    try { await conn.groupLeave(targetJid); } catch {}
    delAluguel(targetJid);

    const _fc = formatarCliente(atual.cliente, { vazio: "" });
    await ctx.reply(__rmd_wrap(box("🗑️ ALUGUEL REMOVIDO", [
      `📍 Grupo: \`${targetJid.split("@")[0]}\``,
      atual.nome_grupo ? `📛 ${atual.nome_grupo}` : "",
      _fc.linha       ? `👤 ${_fc.linha}`        : "",
      atual.dono       ? `👑 Tipo: aluguel do dono` : "",
      `✅ Removido e bot saiu do grupo.`,
    ].filter(Boolean))), { mentions: _fc.mention ? [_fc.mention] : [] });

    if (_fc.mention && !_fc.mention.includes("@lid")) {
      try {
        await conn.sendMessage(_fc.mention, {
          text: box("⚠️ ALUGUEL ENCERRADO", [
            `Seu aluguel foi encerrado pelo dono.`,
            ``,
            `Para contratar um novo plano,`,
            `abra o bot e envie *!alugar*.`,
          ]),
        });
      } catch {}
    }
  },
};
