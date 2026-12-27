import { getOrCreateUser, logMessage, registrarAtividade } from "../banco/db.js";
import { config } from "../ferramentas/config.js";
import { logger } from "../ferramentas/logger.js";
import { extractNumber, normalizeJid, toJid, getParticipantId, unwrapMessageContent, getBotNumber, getBotJid, getBotLid, isGroup, extractText, getContextInfo, getQuotedParticipant, getQuotedId, getQuotedMsg, getGroupAdmins, isBotGroupAdmin, isGroupAdmin, quoteOpt, getRawType } from "../ferramentas/utils.js";
import { isDono, isAdmin, isPremiumUser, isBannedUser, nivelUsuario } from "../ferramentas/permissoes.js";
import { encontrarParticipante, resolverJidParticipante, nomeParticipante } from "./grupo_helpers.js";
import { getGroupMeta } from "./group_meta_cache.js";
import criarEnvio from "./envio.js";
import * as resumoMod from "../sistemas/resumo.js";
import { isCanalAutorizado } from "../config/canais.js";
import { wrapReply as __ctx_visual_wrap } from "../nucleo/ui_visual.js";

// ════════════════════════════════════════════════════════ \\
//         RAYSSA MD v3.5 — helpers/context.js           \\
//   Expõe: número, JID, nome, pushName, ID, marcação      \\
//   Compatível com Baileys 7.x — LID + :device            \\
// ════════════════════════════════════════════════════════ \\










// Cache de instâncias de envio por socket (1 por conexão)
const _envioCache = new WeakMap();
function getEnvio(conn) {
  if (!conn) return null;
  let e = _envioCache.get(conn);
  if (!e) { e = criarEnvio(conn); _envioCache.set(conn, e); }
  return e;
}

// ─── Módulos de sistemas (carregados uma vez, não a cada mensagem) ┣━━━━━━━━━━━━━━
function getResumoMod() { return resumoMod; }

// ─── TIPO DE MENSAGEM (estilo TAU — cru via Baileys.getContentType) ─── \\
//
// rawType  = nome cru retornado pelo Baileys após o unwrap
//            (imageMessage, videoMessage, viewOnceMessageV2, extendedTextMessage,
//             pollCreationMessageV3, etc.) — exatamente como o TAU usa.
// tipoMsg  = alias em PT mapeado a partir do rawType, mantido pra
//            retrocompatibilidade com o resto do bot (eFoto/eVideo/...).
//
// O segredo: detecta o tipo CRU primeiro (preservando viewOnce/edited)
// e só depois unwrappa pra mapear o alias PT. Isso evita o bug em que
// uma figurinha viewOnce era classificada como "outro" porque o unwrap
// agressivo perdia o invólucro original.

const TIPO_PT_POR_RAW = {
  conversation:                "texto",
  extendedTextMessage:         "texto",
  imageMessage:                "imagem",
  videoMessage:                "video",
  ptvMessage:                  "video",
  audioMessage:                "audio",
  pttMessage:                  "audio",
  documentMessage:             "documento",
  documentWithCaptionMessage:  "documento",
  stickerMessage:              "figurinha",
  contactMessage:              "contato",
  contactsArrayMessage:        "contato",
  locationMessage:             "localizacao",
  liveLocationMessage:         "localizacao",
  pollCreationMessage:         "enquete_wpp",
  pollCreationMessageV2:       "enquete_wpp",
  pollCreationMessageV3:       "enquete_wpp",
  buttonsResponseMessage:      "botao",
  templateButtonReplyMessage:  "botao",
  listResponseMessage:         "lista",
  interactiveResponseMessage:  "lista",
  reactionMessage:             "reacao",
  protocolMessage:             "protocolo",
  senderKeyDistributionMessage:"protocolo",
  messageContextInfo:          "protocolo",
};

function detectarTipoMsg(msg) {
  // 1) tipo CRU (estilo TAU)
  const raw = getRawType(msg);
  // 2) tradução PT (alias) — se cair em wrapper (ex: viewOnceMessageV2),
  //    também olhamos o conteúdo desempacotado pra resolver mídia interna.
  if (TIPO_PT_POR_RAW[raw]) return TIPO_PT_POR_RAW[raw];
  const src = unwrapMessageContent(msg.message || {});
  for (const k of Object.keys(src)) {
    if (TIPO_PT_POR_RAW[k]) return TIPO_PT_POR_RAW[k];
  }
  return "outro";
}

// Tipos que CONTAM como "uma mensagem real enviada pelo usuário".
const TIPOS_MENSAGEM = new Set([
  "texto", "imagem", "video", "audio", "documento", "figurinha",
  "contato", "localizacao", "enquete_wpp", "botao", "lista",
]);
function isMensagemReal(tipoMsg) { return TIPOS_MENSAGEM.has(tipoMsg); }

// Tipos de mídia (atalho)
const TIPOS_MIDIA = new Set(["imagem", "video", "audio", "documento", "figurinha"]);
function isMidia(tipoMsg) { return TIPOS_MIDIA.has(tipoMsg); }

// ─── RESOLVE LID → número real usando os participantes do grupo ── \\
// Quando o WhatsApp usa o modo LID, os JIDs de menção chegam como
// "96138564739143@lid" em vez do número real. Esta função faz a
// conversão buscando o participante no groupMeta pelo LID.
function resolverLidParaJid(lid, groupMeta) {
  if (!lid || !lid.endsWith("@lid") || !groupMeta?.participants) return null;
  const lidNum = lid.split("@")[0];

  // No Baileys 7.x o participante pode vir de duas formas em modo LID:
  //   A) { id: "<num>@s.whatsapp.net", lid: "<lid>@lid", phoneNumber: ... }
  //   B) { id: "<lid>@lid",           phoneNumber: "<num>@s.whatsapp.net" }
  // Procuramos o LID em AMBOS os campos (lid e id) e retornamos o número real.
  const p = groupMeta.participants.find((m) => {
    const lidField = (m.lid || "").split("@")[0];
    const idField  = (m.id  || "").endsWith("@lid") ? m.id.split("@")[0] : "";
    return lidField === lidNum || idField === lidNum;
  });
  if (!p) return null;

  // Preferimos o número real (@s.whatsapp.net) — é ele que faz a menção
  // aparecer corretamente como "@Nome" no WhatsApp.
  if (p.phoneNumber && p.phoneNumber.includes("@s.whatsapp.net")) return p.phoneNumber;
  if (p.id && p.id.includes("@s.whatsapp.net")) return p.id;
  if (p.phoneNumber) return `${p.phoneNumber.split("@")[0]}@s.whatsapp.net`;
  return null;
}

// ════════════════════════════════════════════════════════
async function criarContexto(upsert, conn) {
  const msg = upsert.messages?.[0];
  if (!msg || !msg.message) return null;

  const from   = msg.key.remoteJid;
  const eGrupo = isGroup(msg);
  const eCanal = !!from && from.endsWith("@newsletter");

  // ── Remetente ┣━━━━━━━━━━━━━━ \\
  // Canais (@newsletter): key.participant pode vir vazio quando o dono
  // do canal posta — o Baileys não preenche o campo nesse caso.
  // Vasculha campos alternativos antes de desistir.
  const _participantBruto = (eGrupo || eCanal)
    ? (msg.key.participant || msg.participant || "")
    : (msg.key.remoteJid || "");

  let senderAlt = msg.key?.participantAlt
               || msg.key?.remoteJidAlt
               || msg.key?.senderPn
               || null;

  // Em canal com participant vazio: tenta campos alternativos do Baileys
  let senderRaw = _participantBruto;
  if (eCanal && !senderRaw) {
    senderRaw = senderAlt
             || msg.message?.messageContextInfo?.participant
             || msg.message?.messageContextInfo?.remoteJidAlt
             || "";
  }

  // ── Resolve número real quando remetente vem como @lid ──
  // Cobre TANTO grupo (key.participant @lid) quanto privado (key.remoteJid @lid).
  // No PV o WhatsApp pode entregar o LID em remoteJid; o número real
  // costuma vir em remoteJidAlt / senderPn / messageContextInfo.
  const pickRealParticipant = () => {
    const candidates = [
      msg.key?.participantAlt,
      msg.key?.remoteJidAlt,
      msg.key?.senderPn,
      msg.key?.participantPn,
      msg.participantAlt,
      msg.message?.messageContextInfo?.participant,
      msg.message?.messageContextInfo?.participantAlt,
      msg.message?.messageContextInfo?.remoteJidAlt,
    ].filter(Boolean);

    for (const jid of candidates) {
      if (String(jid).includes("@s.whatsapp.net")) return jid;
    }
    return candidates[0] || null;
  };

  if (senderRaw.endsWith("@lid") && !senderAlt) senderAlt = pickRealParticipant();

  let senderFinal = (senderRaw.endsWith("@lid") && senderAlt)
    ? senderAlt
    : senderRaw;

  let autorNumber = extractNumber(senderFinal);        // "5511999999999"
  let autorJid    = normalizeJid(senderFinal);         // "5511...@s.whatsapp.net"
  let autorRealJid = autorJid;

  // ── Texto / tipo ┣━━━━━━━━━━━━━━ \\
  let texto   = extractText(msg);

  // ── Fallback robusto para interactiveResponseMessage ─────────────
  // extractText cobre os casos principais, mas o formato do nativeFlowMessage
  // varia entre versões do WA/Baileys. Se texto ficou vazio, lê direto
  // do payload bruto com todos os campos possíveis.
  if ((msg.message || {}).interactiveResponseMessage && !texto) {
    try {
      const ir = (msg.message || {}).interactiveResponseMessage;
      const params = ir?.nativeFlowResponseMessage?.paramsJson;
      if (params) {
        const j = JSON.parse(params);
        texto =
          j?.id                                 ||
          j?.selected_id                        ||
          j?.selectedId                         ||
          j?.selectedRowId                      ||
          j?.button_id                          ||
          j?.buttonId                           ||
          j?.payload                            ||
          j?.single_select_reply?.selectedRowId ||
          j?.singleSelectReply?.selectedRowId   ||
          j?.list_reply?.id                     ||
          j?.button_reply?.id                   ||
          "";
      }
      if (!texto) {
        texto =
          ir?.nativeFlowResponseMessage?.selectedId    ||
          ir?.nativeFlowResponseMessage?.selectedRowId ||
          ir?.selectedId                               ||
          ir?.selectedRowId                            ||
          ir?.selectedButtonId                         ||
          ir?.listResponseMessage?.singleSelectReply?.selectedRowId ||
          (msg.message || {}).listResponseMessage?.singleSelectReply?.selectedRowId ||
          (msg.message || {}).buttonsResponseMessage?.selectedButtonId             ||
          (msg.message || {}).templateButtonReplyMessage?.selectedId               ||
          "";
      }
      if (!texto && ir?.body?.text) texto = ir.body.text;
      texto = String(texto || "").trim();
    } catch { /* ignora */ }
  }

  const prefixo = config.prefix;
  const start   = Date.now();
  const rawType = getRawType(msg);     // cru do Baileys (estilo TAU): imageMessage, viewOnceMessageV2, ...
  const tipoMsg = detectarTipoMsg(msg);

  // ── Dispositivo (heurística pelo formato do key.id) ──
  // Técnica usada pela Rayssa MD — estima pelo ID da mensagem:
  //   Android  → ID longo (> 21 chars)
  //   iPhone   → ID começa com "3A"
  //   Web/Outro→ demais casos
  const _keyId = msg.key?.id || "";
  const dispositivo = _keyId.length > 21
    ? "Android 🤖"
    : _keyId.substring(0, 2) === "3A"
      ? "iPhone 🍎"
      : "WhatsApp Web 🌐";

  const eFoto      = tipoMsg === "imagem";
  const eVideo     = tipoMsg === "video";
  const eAudio     = tipoMsg === "audio";
  const eFigurinha = tipoMsg === "figurinha";
  const eDocumento = tipoMsg === "documento";
  const eContato   = tipoMsg === "contato";
  const eLocal     = tipoMsg === "localizacao";
  const eEnquete   = tipoMsg === "enquete_wpp";
  const eReacao    = tipoMsg === "reacao";
  const eMidia     = isMidia(tipoMsg);
  const eMensagem  = isMensagemReal(tipoMsg);   // ← flag UNIVERSAL

  // ── Nome do remetente ┣━━━━━━━━━━━━━━ \\
  const autorNome   = msg.pushName || autorNumber;   // nome exibido no WhatsApp

  // ── Banco ┣━━━━━━━━━━━━━━ \\
  const user = getOrCreateUser(autorNumber, autorNome);
  // Registra no log mesmo se não tiver texto (mídia, figurinha, etc) para o !me funcionar 100%
  logMessage(autorNumber, texto || `[${tipoMsg}]`, "in");

  // ── Atividade do grupo (acumulada) ┣━━━━━━━━━━━━━━ \\
  // Classificação: cmd | audio | fig | foto | video | doc | local | enquete | msg
  if (eGrupo && eMensagem) {
    let actType = "msg";
    if (texto && texto.startsWith(prefixo)) actType = "cmd";
    else if (eAudio)      actType = "audio";
    else if (eFigurinha)  actType = "fig";
    else if (eFoto)       actType = "foto";
    else if (eVideo)      actType = "video";
    else if (eDocumento)  actType = "doc";
    else if (eLocal)      actType = "local";
    else if (eEnquete)    actType = "enquete";
    registrarAtividade(from, autorNumber, actType);
    try { getResumoMod()?.registrarHora?.(from); } catch {}
  }

  // ── IDs do bot ┣━━━━━━━━━━━━━━ \\
  const botNumber = getBotNumber(conn);
  const botJid    = getBotJid(conn);
  const botLid    = getBotLid(conn);

  // ── Metadados do grupo ┣━━━━━━━━━━━━━━ \\
  let groupMeta    = null;
  let eAdminGrupo  = false;
  let eBotAdmin    = false;
  let nomeGrupo    = null;
  let descGrupo    = null;
  let membrosGrupo = 0;
  let groupAdmins  = [];

  if (eGrupo) {
    try {
      groupMeta   = await getGroupMeta(conn, from);
      groupAdmins = getGroupAdmins(groupMeta.participants || []);

      if (senderRaw.endsWith("@lid")) {
        const participanteReal = (groupMeta.participants || []).find((p) => {
          return extractNumber(p.id || "") === extractNumber(senderRaw)
              || extractNumber(p.lid || "") === extractNumber(senderRaw)
              || extractNumber(getParticipantId(p)) === extractNumber(senderRaw);
        }) || null;

        if (participanteReal) {
          autorRealJid = resolverJidParticipante(participanteReal) || autorRealJid;
          senderFinal  = autorRealJid;
          autorNumber  = extractNumber(senderFinal);
          autorJid     = normalizeJid(senderFinal);
        }
      }

      eAdminGrupo = isGroupAdmin(groupMeta, autorJid)
                 || (senderAlt ? isGroupAdmin(groupMeta, senderAlt) : false)
                 || (autorRealJid ? isGroupAdmin(groupMeta, autorRealJid) : false);
      eBotAdmin   = isBotGroupAdmin(groupMeta, conn);

      nomeGrupo    = groupMeta.subject || null;
      descGrupo    = groupMeta.desc    || null;
      membrosGrupo = groupMeta.participants?.length || 0;
    } catch (e) {
      logger.error(`[CTX] groupMetadata: ${e.message}`);
    }
  }

  // ── Permissões globais ┣━━━━━━━━━━━━━━ \\
  // IMPORTANTE: calculado DEPOIS da resolução de LID/grupo, e considerando
  // TODOS os identificadores possíveis do remetente (número real, LID,
  // alt do PV). Assim o dono/admin é reconhecido corretamente também em
  // privado, mesmo quando o WhatsApp manda apenas o JID @lid.
  // FIX CANAL: se número ficou vazio em canal, adiciona o número do bot
  // como candidato — só o dono/admin pode postar em canal no WhatsApp.
  const _extraCanal = (eCanal && !autorNumber) ? [botNumber] : [];

  const candidatosAutor = Array.from(new Set([
    autorNumber,
    extractNumber(senderFinal),
    extractNumber(senderRaw),
    extractNumber(autorRealJid),
    senderAlt ? extractNumber(senderAlt) : null,
    ..._extraCanal,
  ].filter(Boolean)));

  let eDono     = candidatosAutor.some((n) => isDono(n));
  let eAdminBot = candidatosAutor.some((n) => isAdmin(n));
  const eBanido = candidatosAutor.some((n) => isBannedUser(n));
  let ePremium  = candidatosAutor.some((n) => isPremiumUser(n));

  // ── Canal autorizado: trata todas as msgs do canal como dono+admin+VIP.
  // O bot só consegue postar em um canal onde é admin de qualquer jeito,
  // então qualquer post visto vem de quem tem permissão total ali.
  if (eCanal && isCanalAutorizado(from)) {
    eDono     = true;
    eAdminBot = true;
    ePremium  = true;
  }


  const nivel = nivelUsuario(autorNumber, groupMeta);

  // ── Citação ┣━━━━━━━━━━━━━━ \\
  const ctxInfo           = getContextInfo(msg);
  const mentionedJidsRaw  = ctxInfo?.mentionedJid || [];

  // FIX LID: converte JIDs de menção que sejam @lid para o número real
  const mentionedJids = mentionedJidsRaw.map((jid) => {
    if (jid.endsWith("@lid") && groupMeta) {
      const real = resolverLidParaJid(jid, groupMeta);
      return real || jid; // se não achar, mantém o original
    }
    return jid;
  });

  const quotedParticipantRaw = getQuotedParticipant(msg);
  // FIX LID: converte participant citado se vier como @lid
  const quotedParticipant = (quotedParticipantRaw?.endsWith("@lid") && groupMeta)
    ? (resolverLidParaJid(quotedParticipantRaw, groupMeta) || quotedParticipantRaw)
    : quotedParticipantRaw;

  const quotedId          = getQuotedId(msg);
  const quotedMsg         = getQuotedMsg(msg);
  const temCitacao        = !!quotedMsg;

  // Menções que existem DENTRO da mensagem citada.
  // Ex.: usuário responde uma resposta do bot que dizia "chama @Fulano";
  // essa lista permite a IA puxar o @Fulano real, não o autor da citação.
  const quotedCtxInfoRaw  = temCitacao ? getContextInfo({ message: quotedMsg }) : null;
  const quotedMentionedRaw = quotedCtxInfoRaw?.mentionedJid || [];
  const quotedMentionedJids = quotedMentionedRaw.map((jid) => {
    if (jid.endsWith("@lid") && groupMeta) {
      const real = resolverLidParaJid(jid, groupMeta);
      return real || jid;
    }
    return jid;
  });

  const quotedType        = temCitacao ? detectarTipoMsg({ message: quotedMsg }) : null;
  const quotedText        = temCitacao
    ? (quotedMsg.conversation || quotedMsg.extendedTextMessage?.text ||
       quotedMsg.imageMessage?.caption || quotedMsg.videoMessage?.caption ||
       quotedMsg.documentMessage?.caption || quotedMsg.ephemeralMessage?.message?.conversation ||
       quotedMsg.ephemeralMessage?.message?.extendedTextMessage?.text || "")
    : null;

  // ─── Flag: mensagem citada é do próprio bot ┣━━━━━━━━━━━━━━
  const quotedEhDoBot = !!(quotedParticipant && botNumber &&
    quotedParticipant.replace(/[^0-9]/g, "") === String(botNumber).replace(/[^0-9]/g, ""));

  // ─── Nome do citado ┣━━━━━━━━━━━━━━
  const quotedPushName   = ctxInfo?.quotedMessage?.pushName || null;
  const quotedNumber     = quotedParticipant ? extractNumber(quotedParticipant) : null;
  const quotedNome       = quotedPushName || quotedNumber || null;

  // ════════════════════════════════════════════════════════
  // RESOLUÇÃO DO ALVO (resolve número, JID, nome, ID)
  // ════════════════════════════════════════════════════════

  // Retorna objeto completo do alvo
  const resolverAlvo = (args, opts = {}) => {
    const { permitirSelf = false } = (typeof opts === "object" && opts !== null) ? opts : {};
    let num  = null;
    let jidA = null;
    let nome = null;

    // 1. Menção @número — PRIORIDADE MÁXIMA
    //    Mesmo que também tenha citado uma msg, @ vence.
    if (mentionedJids.length > 0) {
      num  = extractNumber(mentionedJids[0]);
      jidA = normalizeJid(mentionedJids[0]);
    }
    // 2. Mensagem citada (sem @ junto)
    else if (quotedParticipant) {
      num  = extractNumber(quotedParticipant);
      jidA = normalizeJid(quotedParticipant);
      nome = quotedNome;
    }
    // 3. Argumento digitado (número puro)
    else if (args?.[0]) {
      const clean = args[0].replace(/\D/g, "");
      if (clean.length >= 8) {
        num  = clean;
        jidA = toJid(clean);
      }
    }
    // 4. Self-target — nenhum alvo externo informado, age no próprio autor
    //    Só ativado quando o comando passa { permitirSelf: true }
    else if (permitirSelf) {
      num  = autorNumber;
      jidA = autorJid;
      nome = autorNome;
    }

    if (!num) return null;

    // Busca nome no grupo se disponível
    if (!nome && groupMeta) {
      const p = encontrarParticipante(groupMeta, num);
      if (p) nome = nomeParticipante(p);
    }
    nome = nome || num;

    return {
      numero:  num,           // "5511999999999"
      jid:     jidA,          // "5511...@s.whatsapp.net"
      nome,                   // nome do WhatsApp ou número
      tag:     `@${num}`,     // "@5511999999999"
      mention: [jidA],        // array pronto para `mentions:`
      isSelf:  num === autorNumber, // true quando é o próprio autor
    };
  };

  // Atalhos para retrocompatibilidade
  const getNumber = (args, opts) => resolverAlvo(args, opts)?.numero || null;
  const getAlvo   = resolverAlvo;  // retorna objeto completo

  // ════════════════════════════════════════════════════════
  // HELPERS DE ENVIO
  // ════════════════════════════════════════════════════════

  const reply = async (text) => {
    if (!text) return;
    return conn.sendMessage(from, { text: __ctx_visual_wrap(String(text)) }, quoteOpt(msg));
  };

  const replyMention = async (text, jids = []) => {
    return conn.sendMessage(from, { text: __ctx_visual_wrap(String(text)), mentions: jids }, quoteOpt(msg));
  };

  // Enviar mensagem marcando um alvo
  const replyAlvo = async (text, alvo) => {
    if (!alvo) return reply(text);
    const txt = String(text).replace(/\{nome\}/g, alvo.nome).replace(/\{num\}/g, alvo.numero);
    return conn.sendMessage(from, { text: __ctx_visual_wrap(txt), mentions: alvo.mention }, quoteOpt(msg));
  };

  const react = async (emoji) => {
    return conn.sendMessage(from, { react: { text: emoji, key: msg.key } });
  };

  return {
    // ── Conexão / msg ┣━━━━━━━━━━━━━━
    conn, msg,
    jid: from, from,

    // ── Autor ┣━━━━━━━━━━━━━━
    autorNumber,      // número puro: "5511999999999"
    autorJid,         // JID completo: "5511...@s.whatsapp.net"
    autorRealJid,
    autorNome,        // nome exibido no WhatsApp
    senderAlt,
    user,
    nivel,

    // ── Bot ┣━━━━━━━━━━━━━━
    botNumber, botJid, botLid,

    // ── Texto/tipo ┣━━━━━━━━━━━━━━
    texto, tipoMsg, rawType,
    eFoto, eVideo, eAudio, eFigurinha, eDocumento,
    eContato, eLocal, eEnquete, eReacao,
    eMidia,        // ← true se for qualquer mídia (foto/vídeo/áudio/fig/doc)
    eMensagem,     // ← true se for QUALQUER envio real do usuário

    // ── Localização ┣━━━━━━━━━━━━━━
    eGrupo, eCanal, prefixo, start, dispositivo,

    // ── Permissões ┣━━━━━━━━━━━━━━
    eDono, eAdminBot, eAdminGrupo, eBotAdmin, eBanido, ePremium,

    // ── Grupo ┣━━━━━━━━━━━━━━
    groupMeta, groupAdmins,
    nomeGrupo, descGrupo, membrosGrupo,

    // ── Citação ┣━━━━━━━━━━━━━━
    temCitacao,
    quotedParticipant,  // JID completo do citado
    quotedNumber,       // número puro do citado
    quotedNome,         // nome do citado
    quotedId,
    quotedMsg, quotedType, quotedText,
    quotedEhDoBot,      // true quando a msg citada é do próprio bot
    mentionedJids,      // JIDs de todos @mencionados
    quotedMentionedJids, // JIDs mencionados dentro da mensagem citada

    // ── Helpers ┣━━━━━━━━━━━━━━
    reply,
    replyMention,
    replyAlvo,          // NOVO: reply com substituição {nome}/{num}
    react,
    getNumber,          // retrocompat: retorna número puro ou null
    getAlvo,            // NOVO: retorna { numero, jid, nome, tag, mention }

    // ── Envio completo @systemzero/baileys (todas as funções da doc) ──
    envio: getEnvio(conn),
  };
}

export { criarContexto, detectarTipoMsg, isMensagemReal, isMidia, TIPOS_MENSAGEM, TIPOS_MIDIA, getEnvio };
