import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";
import { downloadContentFromMessage } from "../../../lib/baileys.js";
import { aplicarMetadados } from "../../../ajudantes/sticker_exif.js";
import { getRgTake } from "../../../sistemas/rgtake.js";


// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/geral/midia/take.js              \\
//   Reescreve pack/autor de uma figurinha citada (steal).   \\
//   Uso: !take Nome | Autor                                  \\
//   Atalho sem prefixo: basta enviar apenas "t" citando      \\
//   a figurinha (não aparece no menu, mas funciona).          \\
//   Nome fixo: registre com !rgtake <nome> para sempre usar  \\
//   esse nome em vez do nome do perfil.                       \\
//   Funciona com sticker estático e animado.                 \\
// ════════════════════════════════════════════════════════ \\


/**
 * Coloca o nome completo (quantas palavras for) só no campo author,
 * deixando o pack vazio — fica um nome só, no campo author.
 */
function splitNomeMeio(nomeCompleto) {
  const nome = String(nomeCompleto || "").trim();
  return { pack: "", author: nome };
}

/** Resolve o nome a ser usado: argumento digitado > nome fixo (!rgtake) > nome do perfil. */
function resolverNome(ctx) {
  const raw = (ctx.args || []).join(" ").trim();
  if (raw) return raw.slice(0, 60);

  const fixo = getRgTake(ctx.autorNumber);
  if (fixo) return fixo.slice(0, 60);

  return (ctx.user?.name || "Rayssa").slice(0, 60);
}

async function executarTake(ctx) {
  const { conn, msg, jid, temCitacao, quotedMsg } = ctx;

  const stickerMsg = quotedMsg?.stickerMessage;
  if (!temCitacao || !stickerMsg) {
    return ctx.reply(__rmd_wrap(
      `╭━━〔 🎭 *TAKE / STEAL* 〕━━╮\n` +
      `┃\n` +
      `├› 📌 Cite uma figurinha e use:\n` +
      `├› ${ctx.prefixo}take\n` +
      `├› ${ctx.prefixo}take Nome\n` +
      `├› ou apenas a letra t\n` +
      `┃\n` +
      `├› Sem nome: usa seu nome fixo (!rgtake) ou nome de perfil\n` +
      `├› Com nome: usa o nome digitado\n` +
      `╰┣━━━━━━━━━━━━━━╯`
    ));
  }

  const nome = resolverNome(ctx);
  const { pack, author } = splitNomeMeio(nome);

  try {
    await ctx.react("⏳");

    // 1) Baixa a figurinha original (preserva animação/alfa)
    const stream = await downloadContentFromMessage(stickerMsg, "sticker");
    const chunks = [];
    for await (const ch of stream) chunks.push(ch);
    const buffer = Buffer.concat(chunks);
    if (!buffer.length) throw new Error("Figurinha vazia.");

    // 2) Reescreve EXIF (sem reencodar — qualidade/animação preservadas)
    const novo = aplicarMetadados(buffer, { pack: pack.slice(0, 60), author: author.slice(0, 60) });

    // 3) Reenvia já com os novos metadados
    await conn.sendMessage(
      jid,
      { sticker: novo, mimetype: "image/webp" },
      { quoted: msg }
    );

    await ctx.react("✅");
    await ctx.reply(__rmd_wrap(
      `╭━━〔 🎭 *TAKE APLICADO* 〕━━╮\n` +
      `┃\n` +
      `├› 🏷️ Nome: *${nome}*\n` +
      `╰┣━━━━━━━━━━━━━━╯`
    ));
  } catch (e) {
    await ctx.react("❌");
    await ctx.reply(__rmd_wrap(`🩷 Não consegui reescrever os dados da figurinha.\n_(${(e.message || e).toString().slice(0, 90)})_`));
  }
}

export default {
  nome: "take",
  aliases: ["steal", "robarfig"],
  executar: executarTake,
};

export { executarTake };
