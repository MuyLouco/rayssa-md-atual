import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { addListaTm, removeListaTm, getListaTm, hasListaTm } from "../../banco/db.js";
import { logger } from "../../ferramentas/logger.js";
import { downloadContentFromMessage } from "../../lib/baileys.js";


// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/dono/tm.js  v2.0                 \\
//   Sistema de transmissão para donos do bot.             \\
//   !tm <msg> — envia p/ grupos da listatm marcando todos \\
//   invisível (zero-width space + mention sem @)          \\
// ════════════════════════════════════════════════════════ \\




function ehLinkGrupo(txt) {
  return /chat\.whatsapp\.com\//i.test(txt) || /^https?:\/\//i.test(txt);
}

async function resolverLinkGrupo(conn, link) {
  try {
    const code = link.match(/chat\.whatsapp\.com\/([A-Za-z0-9]+)/i)?.[1];
    if (!code) return null;
    const info = await conn.groupGetInviteInfo(code);
    return info?.id || null;
  } catch { return null; }
}

// Monta texto com marcações invisíveis de todos os membros
// O texto com \u200b entre @número cria a menção sem mostrar o @
function montarMsgComMencoes(texto, participants) {
  // Para cada membro, adicionamos como mention real mas o texto pode não mostrar @
  // O WhatsApp precisa do jid no array mentions + o texto deve conter @número
  // Para "invisível": usamos zero-width space antes do @ : \u200b@numero
  const jids = participants.map(p => {
    const jid = p.id || p;
    return jid;
  }).filter(j => j && !j.endsWith("@lid"));

  // Cria texto com menções invisíveis: o número aparece mas sem destaque visual claro
  // Estratégia: adiciona todos os JIDs como mentions, sem colocar @num no texto visível
  // O WhatsApp vai criar notificação para todos mesmo sem @ aparente no texto
  return { texto, jids };
}

// ═══════════════════════════════════════
//  addtm
// ═══════════════════════════════════════
const cmdAddtm = {
  nome: "addtm", aliases: ["addtransmissao"], categoria: "dono",
  executar: async (ctx) => {
    const arg = ctx.args.join(" ").trim();

    if (arg && ehLinkGrupo(arg)) {
      const jid = await resolverLinkGrupo(ctx.conn, arg);
      if (!jid) return ctx.reply(__rmd_wrap("🩷 Não consegui resolver esse link."));
      if (hasListaTm(jid)) return ctx.reply(__rmd_wrap("🩷 Grupo já está na lista."));
      addListaTm(jid);
      return ctx.reply(__rmd_wrap(
        `╭── 📢 *TRANSMISSÃO* ┣━━━━━━━━━━━━━━╮\n` +
        `├› ✅ Grupo adicionado!\n` +
        `├› 🆔 ${jid}\n` +
        `├› 📋 Total: ${getListaTm().length}\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    if (!ctx.eGrupo) return ctx.reply(__rmd_wrap(
      `╭── 📢 *ADDTM* ┣━━━━━━━━━━━━━━╮\n` +
      `├› Use no grupo ou passe um link:\n` +
      `├› ${ctx.prefixo}addtm <link>\n` +
      `╰┣━━━━━━━━━━━━━━╯`
    ));

    if (hasListaTm(ctx.jid)) return ctx.reply(__rmd_wrap("🩷 Este grupo já está na lista."));
    addListaTm(ctx.jid);
    return ctx.reply(__rmd_wrap(
      `╭── 📢 *TRANSMISSÃO* ┣━━━━━━━━━━━━━━╮\n` +
      `├› ✅ Grupo atual adicionado!\n` +
      `├› 📋 Total: ${getListaTm().length}\n` +
      `╰┣━━━━━━━━━━━━━━╯`
    ));
  },
};

// ═══════════════════════════════════════
//  rmtm
// ═══════════════════════════════════════
const cmdRmtm = {
  nome: "rmtm", aliases: ["rvtm","removetm"], categoria: "dono",
  executar: async (ctx) => {
    const lista = getListaTm();
    if (!lista.length) return ctx.reply(__rmd_wrap("🩷 Lista de transmissão vazia."));

    const idx = parseInt(ctx.args[0]);
    if (isNaN(idx) || idx < 1 || idx > lista.length) {
      const linhas = lista.map((r, i) => `├› ${i + 1}. ${r.group_jid}`).join("\n");
      return ctx.reply(__rmd_wrap(
        `╭── 📢 *REMOVER DA LISTA* ┣━━━━━━━━━━━━━━╮\n` +
        `├› Use: ${ctx.prefixo}rmtm <número>\n` +
        `┣━━━━━━━━━━━━━━\n` +
        `${linhas}\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    const entrada = lista[idx - 1];
    removeListaTm(entrada.group_jid);
    return ctx.reply(__rmd_wrap(
      `╭── 📢 *TRANSMISSÃO* ┣━━━━━━━━━━━━━━╮\n` +
      `├› ✅ Removido!\n` +
      `├› 🆔 ${entrada.group_jid}\n` +
      `╰┣━━━━━━━━━━━━━━╯`
    ));
  },
};

// ═══════════════════════════════════════
//  listatm
// ═══════════════════════════════════════
const cmdListatm = {
  nome: "listatm", aliases: ["listtm"], categoria: "dono",
  executar: async (ctx) => {
    const lista = getListaTm();
    if (!lista.length) return ctx.reply(__rmd_wrap(
      `╭── 📢 *LISTA TRANSMISSÃO* ┣━━━━━━━━━━━━━━╮\n` +
      `├› Nenhum grupo cadastrado.\n` +
      `├› Use: ${ctx.prefixo}addtm para adicionar.\n` +
      `╰┣━━━━━━━━━━━━━━╯`
    ));

    const linhas = lista.map((r, i) => `├› ${i + 1}. \`${r.group_jid}\``).join("\n");
    return ctx.reply(__rmd_wrap(
      `╭── 📢 *LISTA TRANSMISSÃO* ┣━━━━━━━━━━━━━━╮\n` +
      `├› Total: ${lista.length} grupo(s)\n` +
      `┣━━━━━━━━━━━━━━\n` +
      `${linhas}\n` +
      `┣━━━━━━━━━━━━━━\n` +
      `├› ${ctx.prefixo}rmtm <nº> para remover\n` +
      `╰┣━━━━━━━━━━━━━━╯`
    ));
  },
};

// Procura uma imagem na mensagem atual ou na citada
function resolverImagemTm(ctx) {
  const direto = ctx.msg?.message?.imageMessage;
  if (direto) return direto;
  if (ctx.temCitacao && ctx.quotedMsg?.imageMessage) return ctx.quotedMsg.imageMessage;
  return null;
}

async function baixarImagem(imgMsg) {
  const stream = await downloadContentFromMessage(imgMsg, "image");
  const chunks = [];
  for await (const c of stream) chunks.push(c);
  return Buffer.concat(chunks);
}

// ═══════════════════════════════════════
//  tm — transmissão com menção invisível
// ═══════════════════════════════════════
const cmdTm = {
  nome: "tm", aliases: ["transmissao","broadcast"], categoria: "dono",
  executar: async (ctx) => {
    // ctx.args quebra em " +" e não em quebras de linha, então pra
    // preservar a formatação (linhas em branco, negrito etc) extraímos
    // a mensagem direto do texto cru, removendo só o comando (!tm).
    const mensagem = String(ctx.texto || "").replace(/^\s*\S+/, "");
    const imgMsg = resolverImagemTm(ctx);

    if (!mensagem.trim()) {
      return ctx.reply(__rmd_wrap(
        `╭── 📢 *TRANSMISSÃO* ┣━━━━━━━━━━━━━━╮\n` +
        `├› Envia msg p/ todos os grupos da lista.\n` +
        `┣━━━━━━━━━━━━━━\n` +
        `├› Uso: ${ctx.prefixo}tm <mensagem>\n` +
        `├› Ou envie uma foto com legenda\n` +
        `├› ${ctx.prefixo}tm <mensagem>, ou marque\n` +
        `├› (responda) uma foto com o comando.\n` +
        `├› Lista: ${ctx.prefixo}listatm\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    const lista = getListaTm();
    if (!lista.length) return ctx.reply(__rmd_wrap(
      `╭── 📢 *TRANSMISSÃO* ┣━━━━━━━━━━━━━━╮\n` +
      `├› Nenhum grupo na lista!\n` +
      `├› Use ${ctx.prefixo}addtm para adicionar.\n` +
      `╰┣━━━━━━━━━━━━━━╯`
    ));

    let imgBuffer = null;
    if (imgMsg) {
      try {
        await ctx.react("⏳");
        imgBuffer = await baixarImagem(imgMsg);
      } catch (e) {
        logger.warn(`[TM] Falha ao baixar imagem: ${e.message}`);
        return ctx.reply(__rmd_wrap("🩷 Não consegui baixar a foto. Tente novamente."));
      }
    }

    await ctx.reply(__rmd_wrap(
      `╭── 📢 *TRANSMISSÃO INICIADA* ┣━━━━━━━━━━━━━━╮\n` +
      `├› Enviando para ${lista.length} grupo(s)...\n` +
      (imgBuffer ? `├› 🖼️ Com foto + legenda\n` : ``) +
      `╰┣━━━━━━━━━━━━━━╯`
    ));

    let ok = 0, falhou = 0;
    for (const { group_jid } of lista) {
      try {
        if (imgBuffer) {
          await ctx.conn.sendMessage(group_jid, {
            image: imgBuffer,
            caption: mensagem,
          });
        } else {
          await ctx.conn.sendMessage(group_jid, {
            text: mensagem,
          });
        }
        ok++;
        await new Promise(r => setTimeout(r, 1000)); // anti-spam delay
      } catch (e) {
        falhou++;
        logger.warn(`[TM] Falha ao enviar para ${group_jid}: ${e.message}`);
      }
    }

    if (imgBuffer) await ctx.react("✅");

    return ctx.reply(__rmd_wrap(
      `╭── 📢 *TRANSMISSÃO CONCLUÍDA* ┣━━━━━━━━━━━━━━╮\n` +
      `├› ✅ Enviado: ${ok}\n` +
      `├› ❌ Falhou: ${falhou}\n` +
      `╰┣━━━━━━━━━━━━━━╯`
    ));
  },
};

export default [cmdAddtm, cmdRmtm, cmdListatm, cmdTm];
