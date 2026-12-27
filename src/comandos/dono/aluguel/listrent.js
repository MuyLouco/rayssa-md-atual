import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { listAluguelClientes, listAluguelDono, formatarTempoDetalhado, setLastList, setNomeGrupo } from "../../../sistemas/aluguel.js";
import { enviarBotoes, enviarBottomSheet, btn } from "../../../ajudantes/botoes.js";
import { modoTexto } from "../../../ajudantes/sessao_escolha.js";
import { resolverNumeroReal } from "../../../ajudantes/resolver_lid.js";


// ════════════════════════════════════════════════════════
//   RAYSSA MD — dono/aluguel/listrent.js  (v2)
//   • Mostra nome do grupo nos dois (clientes E dono).
//   • Resolve nome via groupMetadata se faltar e persiste.
// ════════════════════════════════════════════════════════

function _ehJidUser(ctx) {
  return ctx.autorJid || ctx.from || ctx.jid;
}

async function _nomeGrupo(conn, jid, salvo) {
  if (salvo) return salvo;
  try {
    const meta = await conn.groupMetadata(jid).catch(() => null);
    if (meta?.subject) {
      setNomeGrupo(jid, meta.subject);
      return meta.subject;
    }
  } catch {}
  return null;
}

async function renderClientes(lista, conn, prefixo = "#") {
  if (!lista.length) {
    return {
      text:
        `╭━━━ 📋 𝐀𝐋𝐔𝐆𝐔𝐄𝐋 𝐂𝐋𝐈𝐄𝐍𝐓𝐄𝐒\n` +
        `├› Nenhum cliente alugado.\n` +
        `╰› \n\n` +
        `_© Muylouco Labs · Rayssa MD 🩷_`,
      mentions: [],
    };
  }

  const mentions = [];
  let msg =
    `╭━━━ 📋 𝐀𝐋𝐔𝐆𝐔𝐄𝐋 𝐂𝐋𝐈𝐄𝐍𝐓𝐄𝐒\n` +
    `├› 📊 Total: ${lista.length}\n` +
    `╰› \n`;

  for (let i = 0; i < lista.length; i++) {
    const r          = lista[i];
    const idx        = i + 1;
    const jidPuro    = r.group_jid.replace("@g.us", "");
    const tempo      = formatarTempoDetalhado(r.horas);
    const nomeGp     = await _nomeGrupo(conn, r.group_jid, r.nome_grupo);

    const clienteRaw = r.cliente || "";
    const isLid      = clienteRaw.endsWith("@lid");
    const rawId      = clienteRaw.replace(/@(s\.whatsapp\.net|lid)$/, "").replace(/\D/g, "");
    const numeroReal = await resolverNumeroReal(conn, r.group_jid, clienteRaw);

    msg += `┃\n`;
    if (numeroReal) {
      mentions.push(`${numeroReal}@s.whatsapp.net`);
      msg += `├› *${idx}-* @${numeroReal} *(${numeroReal})*\n`;
    } else if (rawId) {
      const mentionJid = isLid ? `${rawId}@lid` : `${rawId}@s.whatsapp.net`;
      mentions.push(mentionJid);
      msg += `├› *${idx}-* @${rawId} *(${rawId})*\n`;
    } else {
      msg += `├› *${idx}-* _(sem número)_\n`;
    }
    if (nomeGp) msg += `├› 📛 ${nomeGp}\n`;
    msg += `├› 🪪 Grupo ID: \`${jidPuro}\`\n`;
    msg += `├› ⏳ Aluguel: *${tempo}*\n`;
    msg += `├› 🔎 use *${prefixo}veraluguel ${idx}* para opções\n`;
    msg += `├› 🔗 use *${prefixo}verlink ${idx}* para ver o link\n`;
    msg += `├› 🗑️ *${prefixo}delrent ${idx}*\n`;
    msg += `├› ┣━━━━━━━━━━━━━━\n`;
  }
  msg += `\n_© Muylouco Labs · Rayssa MD 🩷_`;
  return { text: msg, mentions };
}

async function renderDono(lista, conn, prefixo = "#") {
  if (!lista.length) {
    return (
      `╭━━━ 👑 𝐀𝐋𝐔𝐆𝐔𝐄𝐋 𝐃𝐎𝐍𝐎\n` +
      `├› Nenhum grupo do dono.\n` +
      `╰› \n\n` +
      `_© Muylouco Labs · Rayssa MD 🩷_`
    );
  }
  let msg =
    `╭━━━ 👑 𝐀𝐋𝐔𝐆𝐔𝐄𝐋 𝐃𝐎𝐍𝐎\n` +
    `├› 📊 Total: ${lista.length}\n` +
    `╰› \n`;

  for (let i = 0; i < lista.length; i++) {
    const r       = lista[i];
    const idx     = i + 1;
    const jidPuro = r.group_jid.replace("@g.us", "");
    const tempo   = formatarTempoDetalhado(r.horas);
    const nomeGp  = await _nomeGrupo(conn, r.group_jid, r.nome_grupo);

    msg += `┃\n`;
    msg += `├› *${idx}-* Alugado pelo dono.\n`;
    if (nomeGp) msg += `├› 📛 ${nomeGp}\n`;
    msg += `├› 🪪 Grupo ID: \`${jidPuro}\`\n`;
    msg += `├› 📦 Plano: *${tempo}*\n`;
    msg += `├› 🔎 use *${prefixo}veraluguel ${idx}* para opções\n`;
    msg += `├› 🔗 use *${prefixo}verlink ${idx}* para ver o link\n`;
    msg += `├› 🗑️ *${prefixo}delrent ${idx}*\n`;
    msg += `├› ┣━━━━━━━━━━━━━━\n`;
  }
  msg += `\n_© Muylouco Labs · Rayssa MD 🩷_`;
  return msg;
}


export default {
  nome: "listrent",
  aliases: ["listaraluguel", "alugueis", "rentlist"],
  apenasDono: true,
  executar: async (ctx) => {
    if (!ctx.eDono) return ctx.reply(__rmd_wrap("🩷 Apenas o *dono* pode ver esta lista."));

    const userJid = _ehJidUser(ctx);
    const scope   = (ctx.args[0] || "").toLowerCase();

    if (["clientes", "cliente", "c"].includes(scope)) {
      const lista = listAluguelClientes();
      setLastList(userJid, "clientes", lista);
      const { text, mentions } = await renderClientes(lista, ctx.conn, ctx.prefixo);
      return ctx.conn.sendMessage(ctx.jid, { text: __rmd_wrap(text), mentions }, { quoted: ctx.msg });
    }
    if (["dono", "d"].includes(scope)) {
      const lista = listAluguelDono();
      setLastList(userJid, "dono", lista);
      const txt = await renderDono(lista, ctx.conn, ctx.prefixo);
      return ctx.reply(__rmd_wrap(txt));
    }

    // iOS / sem botões → texto direto
    if (modoTexto(ctx)) {
      return ctx.reply(__rmd_wrap(
        `╭━━━ 📋 𝐋𝐈𝐒𝐓𝐀 𝐃𝐄 𝐀𝐋𝐔𝐆𝐔𝐄𝐋\n` +
        `├› Use os subcomandos:\n` +
        `├› • *${ctx.prefixo}listrent clientes* — aluguéis de clientes\n` +
        `├› • *${ctx.prefixo}listrent dono* — grupos do dono\n` +
        `╰› 🩷 Rayssa MD`
      ));
    }
    try {
      return await enviarBottomSheet(ctx, {
        body:
          `╭━━━ 📋 𝐋𝐈𝐒𝐓𝐀 𝐃𝐄 𝐀𝐋𝐔𝐆𝐔𝐄𝐋\n` +
          `├› Escolha a opção abaixo:\n` +
          `╰› `,
        footer:    `_© Muylouco Labs · Rayssa MD 🩷_`,
        listTitle: '〘 Escolha a opção 〙',
        sections: [
          {
            title: '𝐓𝐢𝐩𝐨𝐬 𝐝𝐞 𝐚𝐥𝐮𝐠𝐮𝐞𝐥',
            rows: [
              { title: '👤 𝐀𝐥𝐮𝐠𝐮𝐞𝐥 𝐜𝐥𝐢𝐞𝐧𝐭𝐞𝐬', description: 'Grupos alugados por clientes', id: `${ctx.prefixo}listrent clientes` },
              { title: '👑 𝐀𝐥𝐮𝐠𝐮𝐞𝐥 𝐝𝐨𝐧𝐨',     description: 'Grupos do dono',               id: `${ctx.prefixo}listrent dono` },
            ],
          },
        ],
      });
    } catch (e) {
      console.error('[listrent] menu interativo falhou:', e?.message || e);
      return ctx.reply(__rmd_wrap(
        `╭━━━ 📋 𝐋𝐈𝐒𝐓𝐀 𝐃𝐄 𝐀𝐋𝐔𝐆𝐔𝐄𝐋\n` +
        `├› ${ctx.prefixo}listrent clientes\n` +
        `├› ${ctx.prefixo}listrent dono\n` +
        `╰› Escolha uma das listas acima.`
      ));
    }
  },
};
