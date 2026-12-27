import { wrapReply as __rmd_wrap } from "../nucleo/ui_visual.js";
import { logger } from "../ferramentas/logger.js";
import menugitMod from "../comandos/dono/menugit.js";
import { downloadMediaMessage } from "../lib/baileys.js";


// ════════════════════════════════════════════════════════
//   RAYSSA MD — filtros/pv_dono.js
//   Interceptador de PV do dono:
//   ✅ Link de grupo → entra automaticamente
//   ✅ Arquivo .js/.json/.sh → deploy seguro com sandbox
//   ✅ Arquivo .zip → deploy em lote com validação total
//
//   NOTA: Deploy automático com restart removido.
//   Arquivos enviados pelo PV são aplicados via hot-reload
//   diretamente, sem reiniciar o servidor.
// ════════════════════════════════════════════════════════




// Regex para links de grupo do WhatsApp
const REGEX_LINK_GRUPO = /(?:https?:\/\/)?chat\.whatsapp\.com\/([A-Za-z0-9]{20,})/i;

// ─── Tenta entrar em um grupo via link ┣━━━━━━━━━━━━━━
async function entrarNoGrupo(ctx, link) {
  const match = link.match(REGEX_LINK_GRUPO);
  if (!match) return false;

  const code = match[1];
  try {
    await ctx.reply(__rmd_wrap(`🔍 Link de grupo detectado!\n⏳ Tentando entrar...`));
    const result = await ctx.conn.groupAcceptInvite(code);
    if (result) {
      await ctx.reply(__rmd_wrap(`✅ *Entrei no grupo com sucesso!*\n🔗 Código: \`${code}\``));
      logger.success(`[PV-DONO] Entrei no grupo via link: ${code}`);
    } else {
      await ctx.reply(__rmd_wrap(`⚠️ Não consegui entrar no grupo.\n💡 Verifique se o link ainda é válido.`));
    }
    return true;
  } catch (e) {
    logger.warn(`[PV-DONO] Falha ao entrar no grupo (${code}): ${e.message}`);
    const msg = e.message?.toLowerCase() || "";
    if (msg.includes("inviteCode") || msg.includes("invalid")) {
      await ctx.reply(__rmd_wrap(`❌ Link inválido ou expirado.\n🔗 Código: \`${code}\``));
    } else if (msg.includes("already") || msg.includes("já")) {
      await ctx.reply(__rmd_wrap(`ℹ️ Já estou nesse grupo!\n🔗 Código: \`${code}\``));
    } else {
      await ctx.reply(__rmd_wrap(`❌ Erro ao entrar: *${e.message}*`));
    }
    return true;
  }
}

// ─── Detecta o documentMessage de qualquer wrapper ───────
function extrairDocMsg(msgContent) {
  if (!msgContent) return null;
  return (
    msgContent.documentMessage ||
    msgContent.documentWithCaptionMessage?.message?.documentMessage ||
    null
  );
}

// ─── Detecta se mensagem contém arquivo deployável ───────
function detectarArquivoDeployavel(ctx) {
  const msg = ctx.msg?.message || {};

  const docMsg =
    msg.documentMessage ||
    msg.documentWithCaptionMessage?.message?.documentMessage;

  if (docMsg?.fileName) {
    const nome = docMsg.fileName;
    const ext  = (nome.split(".").pop() || "").toLowerCase();
    if (["js", "json", "sh", "zip"].includes(ext)) {
      return { ext, docMsg, wrapMsg: ctx.msg, fileName: nome };
    }
  }

  return null;
}

// ─── Handler principal do PV do dono ┣━━━━━━━━━━━━━━
async function checkPvDono(ctx) {
  if (ctx.eGrupo || ctx.eCanal) return false;
  if (!ctx.eDono) return false;

  const texto = (ctx.texto || "").trim();

  // ── 1. Link de grupo ┣━━━━━━━━━━━━━━
  if (REGEX_LINK_GRUPO.test(texto)) {
    return await entrarNoGrupo(ctx, texto);
  }
  const ext = ctx.msg?.message?.extendedTextMessage;
  if (ext?.matchedText && REGEX_LINK_GRUPO.test(ext.matchedText)) {
    return await entrarNoGrupo(ctx, ext.matchedText);
  }

  // ── 2. Arquivo deployável (JS/JSON/SH/ZIP) ┣━━━━━━━━━━━━━━
  const arqDetect = detectarArquivoDeployavel(ctx);
  if (!arqDetect) return false;

  // Lazy-load do menugit
  const menugit = menugitMod;

  // ── 2a. ZIP ┣━━━━━━━━━━━━━━
  if (arqDetect.ext === "zip") {
    const { deployZip } = menugit;

    let buffer;
    try {
      buffer = await downloadMediaMessage(arqDetect.wrapMsg, "buffer", {});
    } catch (e) {
      await ctx.reply(__rmd_wrap(`❌ Não consegui baixar o ZIP: ${e.message}`));
      return true;
    }

    if (!buffer?.length) {
      await ctx.reply(__rmd_wrap("❌ ZIP vazio ou corrompido. Tente novamente."));
      return true;
    }

    await deployZip(ctx, buffer, arqDetect.fileName);
    return true;
  }

  // ── 2b. JS / JSON / SH ┣━━━━━━━━━━━━━━
  const { baixarDocumento, deployArquivo } = menugit;

  const ctxDeploy = { ...ctx, eDocumento: true };
  const doc = await baixarDocumento(ctxDeploy);
  if (!doc) {
    await ctx.reply(__rmd_wrap("❌ Não consegui baixar o arquivo. Tente novamente."));
    return true;
  }

  const caption = (
    arqDetect.docMsg?.caption ||
    ctx.msg?.message?.documentWithCaptionMessage?.message?.documentMessage?.caption ||
    ""
  ).toLowerCase();
  const modobruto = caption.includes("--bruto");

  // Aplica diretamente com hot-reload (sem restart)
  const res = await deployArquivo(ctx, doc, { modobruto, quiet: false });
  if (res?.ok) {
    await ctx.reply(__rmd_wrap(
      `✅ *Arquivo aplicado com sucesso!*\n` +
      `📄 \`${res.relativo}\`\n\n` +
      `_Se for um sistema/filtro, use *!reiniciar* para aplicar completamente._`
    ));
  }
  return true;
}

export { checkPvDono };
