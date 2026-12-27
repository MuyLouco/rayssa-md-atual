import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { getLastList, listAluguel, listAluguelClientes, listAluguelDono, getAluguel } from "../../../sistemas/aluguel.js";
import { box } from "../../../sistemas/box.js";


// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — dono/aluguel/verlink.js                   \\
//   Mostra o link de convite de um grupo da última lista   \\
//   exibida pelo listrent (clientes/dono) ou por índice    \\
//   escopado (c1/d1) / JID / ID.                           \\
// ════════════════════════════════════════════════════════ \\




function _ehJidUser(ctx) { return ctx.autorJid || ctx.from || ctx.jid; }

function resolverJid(raw, userJid) {
  if (!raw) return null;
  const t = String(raw).trim();

  if (/^\d{1,3}$/.test(t)) {
    const idx  = parseInt(t, 10) - 1;
    const last = getLastList(userJid);
    if (last && last.items && idx >= 0 && idx < last.items.length) return last.items[idx];
    const todos = listAluguel();
    if (idx >= 0 && idx < todos.length) return todos[idx].group_jid;
    return null;
  }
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
  return null;
}

export default {
  nome: "verlink",
  aliases: ["linkrent", "grouplink"],
  apenasDono: true,

  executar: async (ctx) => {
    if (!ctx.eDono) return ctx.reply(__rmd_wrap("👑 Este comando é exclusivo do meu dono."));

    const userJid = _ehJidUser(ctx);
    const alvo    = ctx.args[0];
    const jid     = resolverJid(alvo, userJid);

    if (!jid) {
      return ctx.reply(__rmd_wrap(
        box("🔗 VERLINK — COMO USAR", [
          `Por índice:  !verlink 1   (usa a última lista)`,
          `Escopo:      !verlink c1  / !verlink d1`,
          `JID/ID:      !verlink 1234567890-1234`,
          ``,
          `Use !listrent para abrir a lista.`,
        ])
      ));
    }

    const reg = getAluguel(jid);
    try {
      const code = await ctx.conn.groupInviteCode(jid);
      const link = `https://chat.whatsapp.com/${code}`;
      return ctx.reply(__rmd_wrap(box("🔗 LINK DO GRUPO", [
        `📍 Grupo: \`${jid.split("@")[0]}\``,
        reg?.nome_grupo ? `📛 ${reg.nome_grupo}` : "",
        ``,
        `🔗 ${link}`,
      ].filter(Boolean))));
    } catch (e) {
      return ctx.reply(__rmd_wrap(`🩷 Não consegui pegar o link: ${e.message}`));
    }
  },
};
