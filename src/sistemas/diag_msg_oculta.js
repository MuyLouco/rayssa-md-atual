import { getGrupoTesteRayssaJid } from "../config/grupos.js";
import { logger } from "../ferramentas/logger.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — sistemas/diag_msg_oculta.js                 \\
//   Comando de DONO, SEM prefixo, disparado pela frase:     \\
//     "tenho uma mensagem no grupo que só eu vejo rs"       \\
//                                                            \\
//   Só funciona dentro de GRUPO. No PV do dono o gatilho     \\
//   é ignorado (não dispara e não responde nada).            \\
//                                                            \\
//   Uso: o dono MARCA (cita) uma mensagem e escreve a       \\
//   frase. O bot NÃO responde nada no chat de origem —      \\
//   nem sucesso, nem erro, nem reação. Ele só ENCAMINHA     \\
//   para o GRUPO DE TESTES:                                 \\
//     1) a própria mensagem citada (forward)                \\
//     2) o DEBUG bruto (JSON do conteúdo + contextInfo)     \\
//     3) o TIPO DE ENVIO (como mandar nesse formato)        \\
//     4) a FORMATAÇÃO completa da mensagem                  \\
// ════════════════════════════════════════════════════════ \\

const FRASE_GATILHO = "tenho uma mensagem no grupo que so eu vejo rs";
const LIMITE_WPP = 4000; // margem segura abaixo do limite de ~4096 do WhatsApp

// Normaliza texto: minúsculas, sem acento, espaços colapsados,
// pontuação final removida — pra frase bater mesmo com "só"/"so",
// ponto final, emojis soltos, etc.
function normalizar(s) {
  return String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")   // remove acentos
    .replace(/[^\w\s]/g, " ")          // remove pontuação/emoji
    .replace(/\s+/g, " ")
    .trim();
}

function ehGatilho(texto) {
  return normalizar(texto) === FRASE_GATILHO;
}

// Descobre a "chave" principal do conteúdo citado (extendedTextMessage,
// imageMessage, stickerMessage, etc.) ignorando wrappers de protocolo.
function chavePrincipal(conteudo) {
  if (!conteudo || typeof conteudo !== "object") return null;
  const IGNORAR = new Set([
    "messageContextInfo",
    "senderKeyDistributionMessage",
  ]);
  for (const k of Object.keys(conteudo)) {
    if (!IGNORAR.has(k)) return k;
  }
  return Object.keys(conteudo)[0] || null;
}

// Monta uma sugestão de "como enviar uma mensagem nesse mesmo formato".
function montarComoEnviar(chave, conteudo, ctx) {
  const c = conteudo?.[chave] || {};
  const alvo = "jidDestino";

  switch (chave) {
    case "conversation":
      return [
        "// Texto simples",
        `await sock.sendMessage("${alvo}", { text: ${JSON.stringify(conteudo.conversation || "")} });`,
      ].join("\n");

    case "extendedTextMessage": {
      const mentions = c?.contextInfo?.mentionedJid;
      const linhas = [
        "// Texto com formatação / menções / preview / citação",
        `await sock.sendMessage("${alvo}", {`,
        `  text: ${JSON.stringify(c.text || "")},`,
      ];
      if (Array.isArray(mentions) && mentions.length)
        linhas.push(`  mentions: ${JSON.stringify(mentions)},`);
      linhas.push("});");
      linhas.push("");
      linhas.push("// Entrega OCULTA (pairwise) só para 1 participante do grupo:");
      linhas.push(`// await sock.relayMessage(grupoJid, msg.message, { participant: { jid: "${alvo}" } });`);
      return linhas.join("\n");
    }

    case "imageMessage":
      return [
        "// Imagem",
        `await sock.sendMessage("${alvo}", {`,
        `  image: { url: "https://..." },`,
        `  caption: ${JSON.stringify(c.caption || "")},`,
        "});",
      ].join("\n");

    case "videoMessage":
      return [
        "// Vídeo",
        `await sock.sendMessage("${alvo}", {`,
        `  video: { url: "https://..." },`,
        `  caption: ${JSON.stringify(c.caption || "")},`,
        c.gifPlayback ? "  gifPlayback: true," : null,
        "});",
      ].filter(Boolean).join("\n");

    case "audioMessage":
      return [
        "// Áudio / PTT",
        `await sock.sendMessage("${alvo}", {`,
        `  audio: { url: "https://..." },`,
        `  ptt: ${c.ptt ? "true" : "false"},`,
        `  mimetype: ${JSON.stringify(c.mimetype || "audio/ogg; codecs=opus")},`,
        "});",
      ].join("\n");

    case "stickerMessage":
      return [
        "// Figurinha",
        `await sock.sendMessage("${alvo}", { sticker: { url: "https://..." } });`,
      ].join("\n");

    case "documentMessage":
      return [
        "// Documento",
        `await sock.sendMessage("${alvo}", {`,
        `  document: { url: "https://..." },`,
        `  mimetype: ${JSON.stringify(c.mimetype || "application/octet-stream")},`,
        `  fileName: ${JSON.stringify(c.fileName || "arquivo")},`,
        "});",
      ].join("\n");

    case "locationMessage":
      return [
        "// Localização",
        `await sock.sendMessage("${alvo}", {`,
        `  location: { degreesLatitude: ${c.degreesLatitude || 0}, degreesLongitude: ${c.degreesLongitude || 0} },`,
        "});",
      ].join("\n");

    default:
      return [
        `// Tipo cru: ${chave}`,
        "// Reenvie relayando o conteúdo bruto:",
        `// await sock.relayMessage("${alvo}", ${JSON.stringify({ [chave]: c }).slice(0, 300)}..., {});`,
      ].join("\n");
  }
}

// Quebra um texto grande em pedaços <= LIMITE_WPP mantendo cabeçalho.
function fatiar(texto) {
  const out = [];
  let resto = String(texto || "");
  while (resto.length > LIMITE_WPP) {
    let corte = resto.lastIndexOf("\n", LIMITE_WPP);
    if (corte < LIMITE_WPP * 0.5) corte = LIMITE_WPP;
    out.push(resto.slice(0, corte));
    resto = resto.slice(corte);
  }
  if (resto) out.push(resto);
  return out;
}

async function enviarBloco(conn, jid, texto) {
  for (const parte of fatiar(texto)) {
    await conn.sendMessage(jid, { text: parte });
  }
}

/**
 * Intercepta a frase-gatilho. Retorna true se tratou (para o fluxo do bot
 * parar aqui). NUNCA responde no chat de origem.
 */
async function tratarDiagMsgOculta(ctx) {
  try {
    if (!ctx?.eDono) return false;
    if (!ctx?.eGrupo) return false; // só dispara dentro de GRUPO — nunca no PV do dono
    if (!ehGatilho(ctx.texto)) return false;

    const conn = ctx.conn;
    const grupoJid = await getGrupoTesteRayssaJid(conn);
    if (!grupoJid) {
      logger.warn("[DIAG_MSG_OCULTA] grupo de testes não resolvido — nada enviado.");
      return true; // gatilho reconhecido: silêncio total no chat de origem
    }

    // Sem mensagem citada: manda um aviso SÓ no grupo de testes.
    if (!ctx.temCitacao || !ctx.quotedMsg) {
      await enviarBloco(
        conn, grupoJid,
        "🔍 *DIAG MSG OCULTA*\n\nO dono usou a frase-gatilho mas *não citou* nenhuma mensagem. Marque (responda) a mensagem e mande a frase de novo."
      );
      return true;
    }

    const conteudo = ctx.quotedMsg;               // objeto de conteúdo cru
    const chave    = chavePrincipal(conteudo);
    const ctxInfo  = conteudo?.[chave]?.contextInfo
                  || conteudo?.extendedTextMessage?.contextInfo
                  || null;

    // 1) Encaminha a PRÓPRIA mensagem citada pro grupo de testes.
    try {
      const pseudoMsg = {
        key: {
          remoteJid: ctx.jid,
          fromMe: !!ctx.quotedEhDoBot,
          id: ctx.quotedId || undefined,
          participant: ctx.quotedParticipant || undefined,
        },
        message: conteudo,
      };
      await conn.sendMessage(grupoJid, { forward: pseudoMsg });
    } catch (e) {
      // Se o forward falhar (tipo não encaminhável), manda ao menos o texto.
      const t = ctx.quotedText || "(sem texto — tipo não encaminhável)";
      await enviarBloco(conn, grupoJid, `📩 *MENSAGEM CITADA (fallback)*\n\n${t}`);
      logger.warn(`[DIAG_MSG_OCULTA] forward falhou: ${e?.message || e}`);
    }

    // 2) DEBUG bruto
    const debug = {
      origem: ctx.jid,
      eGrupo: ctx.eGrupo,
      eCanal: ctx.eCanal,
      quotedId: ctx.quotedId,
      quotedParticipant: ctx.quotedParticipant,
      quotedNumber: ctx.quotedNumber,
      quotedNome: ctx.quotedNome,
      quotedEhDoBot: ctx.quotedEhDoBot,
      quotedType: ctx.quotedType,
      chavePrincipal: chave,
      mentionedJids: ctxInfo?.mentionedJid || [],
    };
    await enviarBloco(
      conn, grupoJid,
      "🔍 *DEBUG — MSG CITADA*\n```" + JSON.stringify(debug, null, 2) + "```"
    );

    // 3) TIPO DE ENVIO (como posso enviar uma mensagem nesse formato)
    await enviarBloco(
      conn, grupoJid,
      "📤 *TIPO DE ENVIO*\n_Como reproduzir uma mensagem nesse formato:_\n\n```" +
      montarComoEnviar(chave, conteudo, ctx) + "```"
    );

    // 4) FORMATAÇÃO COMPLETA (estrutura bruta do conteúdo)
    await enviarBloco(
      conn, grupoJid,
      "🧩 *FORMATAÇÃO COMPLETA*\n```" + JSON.stringify(conteudo, null, 2) + "```"
    );

    return true;
  } catch (e) {
    logger.error(`[DIAG_MSG_OCULTA] ${e?.stack || e?.message || e}`);
    // Mesmo em erro: reconhecemos o gatilho e não respondemos no origem.
    return true;
  }
}

export { tratarDiagMsgOculta, ehGatilho };
