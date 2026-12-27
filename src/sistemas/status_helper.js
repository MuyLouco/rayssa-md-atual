import crypto from "node:crypto";
import { generateWAMessageFromContent, prepareWAMessageMedia } from "../lib/baileys.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — sistemas/status_helper.js                  \\
//   Posta QUALQUER tipo de conteúdo (texto, imagem, vídeo,  \\
//   áudio, imagem/vídeo com legenda) como status de grupo    \\
//   (GroupStatusMessageV2), com suporte a "Amigos Próximos"   \\
//   (Close Friends) via audienceType: 1.                       \\
//                                                                \\
//   Baseado na seção 26 da doc do @systemzero/baileys — o        \\
//   atalho simples `groupStatus: true` do sendMessage NÃO         \\
//   suporta Close Friends, então pra isso a doc pede pra montar     \\
//   a mensagem "crua" com generateWAMessageFromContent + relayMessage \\
//   (é exatamente o que fazemos aqui, pros 4 tipos de conteúdo).       \\
// ════════════════════════════════════════════════════════ \\

/**
 * @param {import('../lib/baileys.js')} sock  conexão ativa (ctx.conn)
 * @param {string} jid                         grupo de destino
 * @param {object} opts
 * @param {"text"|"image"|"video"|"audio"} opts.tipo
 * @param {string}  [opts.texto]                texto puro OU legenda (image/video)
 * @param {Buffer}  [opts.buffer]                mídia (obrigatório se não for "text")
 * @param {string}  [opts.mimetype]              mimetype da mídia (recomendado p/ áudio)
 * @param {boolean} [opts.closeFriends]          true = só "Amigos Próximos"
 */
async function postarStatusGrupo(sock, jid, { tipo, texto = "", buffer, mimetype, closeFriends = false }) {
  if (tipo !== "text" && !buffer) throw new Error("Buffer de mídia obrigatório para esse tipo de status.");

  const messageSecret = crypto.randomBytes(32);
  const contextInfo = { isGroupStatus: true };
  if (closeFriends) contextInfo.statusAudienceMetadata = { audienceType: 1 };

  let innerMessage;

  if (tipo === "text") {
    innerMessage = {
      extendedTextMessage: { text: texto || "", contextInfo },
    };
  } else {
    const campoMidia = tipo === "image" ? "image" : tipo === "video" ? "video" : "audio";
    const mediaPayload = { [campoMidia]: buffer };
    if (mimetype) mediaPayload.mimetype = mimetype;

    const prep = await prepareWAMessageMedia(mediaPayload, { upload: sock.waUploadToServer });
    const chaveMsg = `${campoMidia}Message`;
    const conteudoMidia = { ...prep[chaveMsg], contextInfo };
    if (texto && (tipo === "image" || tipo === "video")) conteudoMidia.caption = texto;

    innerMessage = { [chaveMsg]: conteudoMidia };
  }

  const msg = generateWAMessageFromContent(jid, {
    messageContextInfo: { messageSecret },
    groupStatusMessageV2: {
      message: {
        ...innerMessage,
        messageContextInfo: { messageSecret },
      },
    },
  }, {});

  await sock.relayMessage(jid, msg.message, { messageId: msg.key.id });
  return msg;
}

// ── Detecta "/vip" no fim do texto (colado: "texto/vip" OU separado:
// "texto /vip") e devolve o texto já limpo + se é pra Amigos Próximos.
function extrairFlagVip(textoBruto = "") {
  const re = /\s*\/vip\s*$/i;
  const closeFriends = re.test(textoBruto);
  const texto = closeFriends ? textoBruto.replace(re, "").trim() : textoBruto.trim();
  return { texto, closeFriends };
}

export { postarStatusGrupo, extrairFlagVip };
