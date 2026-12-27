import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
import { quoteOpt } from "../ferramentas/utils.js";
import { logger } from "../ferramentas/logger.js";
import {
  generateForwardMessageContent, generateWAMessageFromContent, generateWAMessage,
  generateMessageIDV2, prepareWAMessageMedia, loadMB,
  bindPaymentGuard, badMacHandler, resolveLidPhoneFromGroup, sharedLidPhoneCache,
  resolveUsername, isUsername, createMessageScheduler, getName, getDevice,
  getAggregateVotesInPollMessage, proto,
} from "../lib/baileys.js";
import crypto from "node:crypto";

let __AIRich = null;
let __aiRichAvisoLogado = false;
function getAIRich() {
  if (__AIRich) return __AIRich;
  // Reaproveita o loader já existente (lib/baileys.js) em vez de fazer um
  // segundo require separado — mesma origem, um só ponto de falha pra debugar.
  const mb = typeof loadMB === "function" ? loadMB() : null;
  __AIRich = mb?.AIRich || null;
  if (!__AIRich && !__aiRichAvisoLogado) {
    __aiRichAvisoLogado = true;
    logger.warn?.(
      `[AIRICH] Classe AIRich não encontrada em @systemzero/baileys/lib/MB.cjs ` +
      `(mb=${mb ? Object.keys(mb).join(",") : "null/indisponível"}). ` +
      `As respostas de IA vão cair pro texto normal (fallback).`
    );
  }
  return __AIRich;
}

// ════════════════════════════════════════════════════════════════════════ \\
//   RAYSSA MD — ajudantes/envio.js                                         \\
//                                                                          \\
//   Wrappers oficiais para TODAS as funções de envio da                    \\
//   @systemzero/baileys v1.0.5 — mantendo o formato/sintaxe da             \\
//   documentação oficial. Nenhum comando é adicionado aqui: este           \\
//   módulo apenas centraliza as chamadas para uso futuro.                  \\
//                                                                          \\
//   Uso:                                                                   \\
//     const envio = require("./ajudantes/envio.js")(conn);                 \\
//     await envio.image(jid, { url: "..." }, "legenda");                   \\
//     // ou diretamente pelo contexto:                                     \\
//     await ctx.envio.poll(jid, "Pergunta?", ["A","B"], 1);                \\
// ════════════════════════════════════════════════════════════════════════ \\



// ─── normaliza "media" (Buffer | string URL | { url } | { stream }) ───
function normMedia(m) {
  if (!m) return m;
  if (Buffer.isBuffer(m)) return m;
  if (typeof m === "string") {
    if (/^https?:\/\//i.test(m)) return { url: m };
    return { url: m }; // path local também aceito por Baileys
  }
  return m;
}

function withQuoted(quoted) {
  if (!quoted) return undefined;
  // permite passar a msg crua ou já um { quoted: ... }
  if (quoted.quoted) return quoted;
  return quoteOpt(quoted);
}

// ════════════════════════════════════════════════════════════════════════
//                              FACTORY
// ════════════════════════════════════════════════════════════════════════
function criarEnvio(conn) {
  if (!conn) throw new Error("envio.js: conn (socket) é obrigatório");
  const send = (jid, content, opts) => conn.sendMessage(jid, content, opts);

  // ── helpers internos ──────────────────────────────────────────────
  const E = {};

  // ═════════════════════ TEXTO / FORMATAÇÕES ══════════════════════════
  E.text = (jid, text, opts = {}) =>
    send(jid, { text: String(text ?? ""), ...(opts.extra || {}) }, withQuoted(opts.quoted));

  E.reply = (jid, text, quoted) =>
    send(jid, { text: String(text ?? "") }, withQuoted(quoted));

  E.mention = (jid, text, mentions = [], quoted) =>
    send(jid, { text: String(text ?? ""), mentions }, withQuoted(quoted));

  E.linkPreview = (jid, text, quoted) =>
    send(jid, { text: String(text ?? "") }, withQuoted(quoted));

  // ═════════════════════ MÍDIA ════════════════════════════════════════
  E.image = (jid, image, caption = "", opts = {}) =>
    send(jid, {
      image: normMedia(image),
      ...(caption ? { caption: String(caption) } : {}),
      ...(opts.mentions ? { mentions: opts.mentions } : {}),
      ...(opts.viewOnce ? { viewOnce: true } : {}),
      ...(opts.extra || {}),
    }, withQuoted(opts.quoted));

  E.video = (jid, video, caption = "", opts = {}) =>
    send(jid, {
      video: normMedia(video),
      ...(caption ? { caption: String(caption) } : {}),
      ...(opts.gifPlayback ? { gifPlayback: true } : {}),
      ...(opts.mimetype ? { mimetype: opts.mimetype } : { mimetype: "video/mp4" }),
      ...(opts.mentions ? { mentions: opts.mentions } : {}),
      ...(opts.viewOnce ? { viewOnce: true } : {}),
      ...(opts.extra || {}),
    }, withQuoted(opts.quoted));

  E.gif = (jid, video, caption = "", opts = {}) =>
    E.video(jid, video, caption, { ...opts, gifPlayback: true });

  E.audio = (jid, audio, opts = {}) =>
    send(jid, {
      audio: normMedia(audio),
      mimetype: opts.ptt ? "audio/ogg; codecs=opus" : (opts.mimetype || "audio/mp4"),
      ...(opts.ptt ? { ptt: true } : {}),
      ...(opts.extra || {}),
    }, withQuoted(opts.quoted));

  E.ptt = (jid, audio, opts = {}) => E.audio(jid, audio, { ...opts, ptt: true });

  E.document = (jid, document, opts = {}) =>
    send(jid, {
      document: normMedia(document),
      mimetype: opts.mimetype || "application/octet-stream",
      ...(opts.fileName ? { fileName: opts.fileName } : {}),
      ...(opts.caption ? { caption: String(opts.caption) } : {}),
      ...(opts.extra || {}),
    }, withQuoted(opts.quoted));

  E.sticker = (jid, sticker, opts = {}) =>
    send(jid, { sticker: normMedia(sticker), ...(opts.extra || {}) }, withQuoted(opts.quoted));

  E.location = (jid, { lat, lng, name = "", address = "" } = {}, opts = {}) =>
    send(jid, {
      location: {
        degreesLatitude: Number(lat),
        degreesLongitude: Number(lng),
        ...(name ? { name } : {}),
        ...(address ? { address } : {}),
      },
    }, withQuoted(opts.quoted));

  E.contact = (jid, { displayName, vcards = [] } = {}, opts = {}) =>
    send(jid, {
      contacts: {
        displayName: String(displayName || "Contato"),
        contacts: vcards.map((v) => (typeof v === "string" ? { vcard: v } : v)),
      },
    }, withQuoted(opts.quoted));

  // Monta um vCard rapidinho a partir de { nome, numero, org }
  E.vcard = ({ nome = "Contato", numero = "", org = "" } = {}) => {
    const tel = String(numero).replace(/\D/g, "");
    return [
      "BEGIN:VCARD",
      "VERSION:3.0",
      `FN:${nome}`,
      `ORG:${org};`,
      `TEL;type=CELL;type=VOICE;waid=${tel}:+${tel}`,
      "END:VCARD",
    ].join("\n");
  };

  // ═════════════════════ ENQUETE / REAÇÃO ═════════════════════════════
  E.poll = (jid, name, values = [], selectableCount = 1, opts = {}) =>
    send(jid, {
      poll: { name: String(name), values: values.map(String), selectableCount: Number(selectableCount) || 1 },
    }, withQuoted(opts.quoted));

  E.react = (jid, key, emoji = "❤️") =>
    send(jid, { react: { text: String(emoji), key } });

  E.unreact = (jid, key) => send(jid, { react: { text: "", key } });

  // ═════════════════════ EDIÇÃO / DELEÇÃO / FIXAR / EFÊMERO ═══════════
  E.edit = (jid, key, text) => send(jid, { text: String(text), edit: key });
  E.delete = (jid, key) => send(jid, { delete: key });
  E.pin = (jid, key, time = 86400) => send(jid, { pin: { type: 1, time, key } });
  E.unpin = (jid, key) => send(jid, { pin: { type: 2, time: 0, key } });

  E.viewOnceImage = (jid, image, caption = "", opts = {}) =>
    E.image(jid, image, caption, { ...opts, viewOnce: true });
  E.viewOnceVideo = (jid, video, caption = "", opts = {}) =>
    E.video(jid, video, caption, { ...opts, viewOnce: true });

  E.ephemeral = (jid, segundos) => send(jid, { disappearingMessagesInChat: segundos || false });
  E.disableEphemeral = (jid) => send(jid, { disappearingMessagesInChat: false });

  // ═════════════════════ BOTÕES / LISTA / INTERATIVOS ════════════════
  E.quickButtons = (jid, { text, footer = "", buttons = [] } = {}, opts = {}) =>
    send(jid, {
      text: String(text || ""),
      ...(footer ? { footer: String(footer) } : {}),
      buttons: buttons.map((b) => ({
        buttonText: { displayText: String(b.text || b.displayText || "Botão") },
        buttonId: String(b.id || b.buttonId || ""),
      })),
    }, withQuoted(opts.quoted));

  E.list = (jid, {
    title, text, footer = "", buttonText = "Abrir", sections = [],
  } = {}, opts = {}) =>
    send(jid, {
      listMessage: {
        title: String(title || ""),
        text: String(text || ""),
        footer: String(footer || ""),
        buttonText: String(buttonText || "Abrir"),
        sections: sections.map((s) => ({
          title: String(s.title || ""),
          rows: (s.rows || []).map((r) => ({
            title: String(r.title || ""),
            description: String(r.description || ""),
            rowId: String(r.rowId || r.id || ""),
          })),
        })),
      },
    }, withQuoted(opts.quoted));

  // Botões nativos no formato cru da doc (interactiveButtons)
  E.interactiveButtons = (jid, {
    text = "", footer = "", header = null, buttons = [], image = null, video = null,
  } = {}, opts = {}) => {
    const content = {
      interactiveButtons: buttons,
      ...(text ? { text: String(text) } : {}),
      ...(footer ? { footer: String(footer) } : {}),
      ...(header ? { header } : {}),
      ...(image ? { image: normMedia(image) } : {}),
      ...(video ? { video: normMedia(video) } : {}),
    };
    return send(jid, content, withQuoted(opts.quoted));
  };

  // Helpers de buttonParamsJson para montar interactiveButtons
  E.btnQuick = (display_text, id) => ({
    name: "quick_reply",
    buttonParamsJson: JSON.stringify({ display_text: String(display_text), id: String(id) }),
  });
  E.btnUrl = (display_text, url, merchant_url = url) => ({
    name: "cta_url",
    buttonParamsJson: JSON.stringify({ display_text: String(display_text), url: String(url), merchant_url: String(merchant_url) }),
  });
  E.btnCopy = (display_text, copy_code) => ({
    name: "cta_copy",
    buttonParamsJson: JSON.stringify({ display_text: String(display_text), copy_code: String(copy_code) }),
  });
  E.btnCall = (display_text, phone_number) => ({
    name: "cta_call",
    buttonParamsJson: JSON.stringify({ display_text: String(display_text), phone_number: String(phone_number) }),
  });

  // Pagamento nativo
  E.payment = (jid, {
    text = "Pagamento",
    currency = "BRL",
    valueCents,                // ex.: 5000 = R$50,00
    referenceId = `PED-${Date.now()}`,
    type = "physical-goods",
    items = [],                // [{ name, valueCents, quantity }]
  } = {}, opts = {}) => {
    const subtotal = items.reduce((s, it) => s + (Number(it.valueCents) * (Number(it.quantity) || 1)), 0) || Number(valueCents) || 0;
    return send(jid, {
      interactiveButtons: [{
        name: "review_and_pay",
        buttonParamsJson: JSON.stringify({
          currency,
          total_amount: { value: subtotal, offset: 100 },
          reference_id: referenceId,
          type,
          order: {
            status: "pending",
            subtotal: { value: subtotal, offset: 100 },
            order_type: "ORDER",
            items: items.map((it) => ({
              name: String(it.name),
              amount: { value: Number(it.valueCents), offset: 100 },
              quantity: Number(it.quantity) || 1,
              sale_amount: { value: Number(it.valueCents), offset: 100 },
            })),
          },
        }),
      }],
      text: String(text),
    }, withQuoted(opts.quoted));
  };

  // Produto
  E.product = (jid, {
    title, description = "", thumbnail = null,
    productId = "", retailerId = "", priceAmount1000 = 0,
    currencyCode = "BRL", url = "", body = "", footer = "",
    buttons = [],
  } = {}, opts = {}) =>
    send(jid, {
      productMessage: {
        title: String(title || ""),
        description: String(description || ""),
        ...(thumbnail ? { thumbnail: normMedia(thumbnail) } : {}),
        productId, retailerId,
        priceAmount1000: Number(priceAmount1000) || 0,
        currencyCode, url, body, footer,
        buttons,
      },
    }, withQuoted(opts.quoted));

  // ═════════════════════ RICH (Meta AI style) ════════════════════════
  // Usam métodos diretos do socket (@systemzero/baileys v1.0.4+)
  E.richText  = (jid, text, quoted)             => conn.sendRichText?.(jid, String(text), withQuoted(quoted));
  E.richCode  = (jid, title, language, code)    => conn.sendRichCode?.(jid, String(title || ""), String(language || ""), String(code || ""));
  E.richList  = (jid, title, items = [])        => conn.sendRichList?.(jid, String(title || ""), items.map(String));
  E.richTable = (jid, title, rows = [], footer = "") => conn.sendRichTable?.(jid, String(title || ""), rows, String(footer || ""));
  E.richFull  = (jid, payload = {})             => conn.sendRichFull?.(jid, payload);
  E.richReels = (jid, title, header, query, results = []) =>
    conn.sendRichReels?.(jid, String(title || ""), String(header || ""), String(query || ""), results);
  E.perplexity = (jid, pergunta, opts = {})     => conn.sendPerplexity?.(jid, String(pergunta), withQuoted(opts.quoted));

  // ═════════════════════ TIPOS ESPECIAIS ═════════════════════════════
  E.album = (jid, midias = [], opts = {}) =>
    send(jid, {
      album: midias.map((m) => {
        if (m.image)  return { image: normMedia(m.image), ...(m.caption ? { caption: m.caption } : {}) };
        if (m.video)  return { video: normMedia(m.video), ...(m.caption ? { caption: m.caption } : {}) };
        return m;
      }),
    }, withQuoted(opts.quoted));

  E.event = (jid, {
    name, description = "", location = null, joinLink = "",
    startTime, endTime, extraGuestsAllowed = true, isCanceled = false,
  } = {}, opts = {}) =>
    send(jid, {
      eventMessage: {
        name: String(name || ""),
        description: String(description || ""),
        ...(location ? { location } : {}),
        ...(joinLink ? { joinLink } : {}),
        startTime: Number(startTime) || Date.now(),
        endTime:   Number(endTime)   || (Date.now() + 3600000),
        extraGuestsAllowed: !!extraGuestsAllowed,
        isCanceled: !!isCanceled,
      },
    }, withQuoted(opts.quoted));

  E.pollResult = (jid, { name, pollType = 0, votes = [] } = {}, opts = {}) =>
    send(jid, {
      pollResult: {
        name: String(name || ""),
        pollType: Number(pollType) || 0,
        votes: votes.map((v) => ({
          name: String(v.name || v.optionName || ""),
          voteCount: Number(v.voteCount || v.optionVoteCount || v.count || 0),
        })),
      },
    }, withQuoted(opts.quoted));

  E.groupStatus = (jid, { image = null, video = null, caption = "" } = {}, opts = {}) =>
    send(jid, {
      ...(image ? { image: normMedia(image) } : {}),
      ...(video ? { video: normMedia(video) } : {}),
      ...(caption ? { caption: String(caption) } : {}),
      groupStatus: true,
    }, withQuoted(opts.quoted));

  E.requestPayment = (jid, {
    amount, currency = "BRL", from, expirySeconds = 86400, note = "",
  } = {}) =>
    send(jid, {
      requestPaymentMessage: {
        amount: Number(amount),
        currency,
        from,
        expiry: Math.floor(Date.now() / 1000) + Number(expirySeconds || 86400),
        note: String(note),
      },
    });

  // ═════════════════════ NOVIDADES v1.0.5 ════════════════════════════

  // ViewOnce V2 e V2 Extension
  E.viewOnceV2Image = (jid, image, caption = "", opts = {}) =>
    send(jid, { image: normMedia(image), ...(caption ? { caption: String(caption) } : {}), viewOnceV2: true, ...(opts.extra || {}) }, withQuoted(opts.quoted));
  E.viewOnceV2Video = (jid, video, caption = "", opts = {}) =>
    send(jid, { video: normMedia(video), ...(caption ? { caption: String(caption) } : {}), viewOnceV2: true, ...(opts.extra || {}) }, withQuoted(opts.quoted));
  E.viewOnceV2ExtImage = (jid, image, caption = "", opts = {}) =>
    send(jid, { image: normMedia(image), ...(caption ? { caption: String(caption) } : {}), viewOnceV2Extension: true, ...(opts.extra || {}) }, withQuoted(opts.quoted));

  // Spoiler
  E.spoiler = (jid, image, caption = "", opts = {}) =>
    send(jid, { image: normMedia(image), ...(caption ? { caption: String(caption) } : {}), spoiler: true, ...(opts.extra || {}) }, withQuoted(opts.quoted));

  // Lottie (sticker animado especial)
  E.lottie = (jid, sticker, opts = {}) =>
    send(jid, { sticker: normMedia(sticker), isLottie: true, ...(opts.extra || {}) }, withQuoted(opts.quoted));

  // Keep (salvar/remover mensagem)
  E.keep    = (jid, key) => send(jid, { keep: key, type: 1 });
  E.unkeep  = (jid, key) => send(jid, { keep: key, type: 2 });

  // Invoice (nota fiscal com legenda)
  E.invoice = (jid, image, invoiceNote = "", opts = {}) =>
    send(jid, { image: normMedia(image), invoiceNote: String(invoiceNote), ...(opts.extra || {}) }, withQuoted(opts.quoted));

  // External Ad Reply
  E.externalAdReply = (jid, { text, title, body = "", thumbnail = null, mediaType = 1, sourceUrl = "", renderLargerThumbnail = true } = {}, opts = {}) =>
    send(jid, {
      text: String(text || ""),
      externalAdReply: {
        title: String(title || ""),
        body: String(body),
        ...(thumbnail ? { thumbnail: normMedia(thumbnail) } : {}),
        mediaType: Number(mediaType),
        sourceUrl: String(sourceUrl),
        renderLargerThumbnail: !!renderLargerThumbnail,
      },
    }, withQuoted(opts.quoted));

  // Mention All (@all)
  E.mentionAll = (jid, text = "👋 @all", opts = {}) =>
    send(jid, { text: String(text), mentionAll: true, ...(opts.extra || {}) }, withQuoted(opts.quoted));

  // Convite de pagamento nativo
  E.paymentInvite = (jid, serviceType = 3, opts = {}) =>
    send(jid, { paymentInviteServiceType: Number(serviceType), ...(opts.extra || {}) }, withQuoted(opts.quoted));

  // Template Buttons (clássico)
  E.templateButtons = (jid, { text, buttons = [] } = {}, opts = {}) =>
    send(jid, {
      text: String(text || ""),
      templateButtons: buttons.map((b) => {
        if (b.id)   return { text: String(b.text || b.display_text || "Resposta"), id:   String(b.id) };
        if (b.url)  return { text: String(b.text || b.display_text || "Site"),     url:  String(b.url) };
        if (b.call) return { text: String(b.text || b.display_text || "Ligar"),    call: String(b.call) };
        return b;
      }),
    }, withQuoted(opts.quoted));

  // Sections (lista clássica)
  E.sections = (jid, { text, buttonText = "Ver opções", sections = [] } = {}, opts = {}) =>
    send(jid, {
      text: String(text || ""),
      buttonText: String(buttonText),
      sections: sections.map((s) => ({
        title: String(s.title || ""),
        rows: (s.rows || []).map((r) => ({
          title: String(r.title || ""),
          description: String(r.description || ""),
          id: String(r.id || r.rowId || ""),
        })),
      })),
    }, withQuoted(opts.quoted));

  // nativeFlow interativo como template
  E.nativeFlow = (jid, { text, buttons = [] } = {}, opts = {}) =>
    send(jid, {
      text: String(text || ""),
      nativeFlow: buttons.map((b) => ({
        text: String(b.text || b.display_text || "Opção"),
        ...(b.id  ? { id: String(b.id) }   : {}),
        ...(b.url ? { url: String(b.url) } : {}),
      })),
      interactiveAsTemplate: true,
    }, withQuoted(opts.quoted));

  // Audio no rodapé de interativo
  E.audioFooter = (jid, { text, nativeFlow: buttons = [], audioFooter: audio } = {}, opts = {}) =>
    send(jid, {
      text: String(text || ""),
      nativeFlow: buttons,
      audioFooter: normMedia(audio),
    }, withQuoted(opts.quoted));

  // Carousel (cards)
  E.carousel = (jid, { cards = [], footer = "" } = {}, opts = {}) =>
    send(jid, {
      cards: cards.map((c) => ({
        ...(c.image ? { image: normMedia(c.image) } : {}),
        ...(c.video ? { video: normMedia(c.video) } : {}),
        ...(c.caption  ? { caption: String(c.caption) }   : {}),
        ...(c.title    ? { title:   String(c.title) }     : {}),
        ...(c.nativeFlow ? {
          nativeFlow: c.nativeFlow.map((b) => ({
            text: String(b.text || ""),
            ...(b.id  ? { id: String(b.id) }   : {}),
            ...(b.url ? { url: String(b.url) } : {}),
          })),
        } : {}),
      })),
      ...(footer ? { footer: String(footer) } : {}),
    }, withQuoted(opts.quoted));

  // Encaminhar mensagem
  E.encaminhar = async (jid, message, quoted) => {
    
    const content = generateForwardMessageContent(message, false);
    const msg     = generateWAMessageFromContent(jid, content, quoted ? { quoted: withQuoted(quoted) } : undefined);
    await conn.relayMessage(jid, msg.message, { messageId: msg.key.id });
    return msg;
  };

  // ═════════════════════ STICKER PACK NATIVO ═════════════════════════
  // Envia um pack real que aparece na aba de stickers do WhatsApp.
  // Requer @systemzero/baileys >= 1.0.5
  E.stickerPack = (jid, {
    cover,
    stickers = [],   // [{ data, emojis }]
    name        = "Pack",
    publisher   = "Muylouco Labs",
    description = "",
  } = {}, opts = {}) =>
    send(jid, {
      cover:      normMedia(cover),
      stickers:   stickers.map((s) => ({
        data:   normMedia(s.data),
        emojis: Array.isArray(s.emojis) ? s.emojis : [],
      })),
      name:        String(name),
      publisher:   String(publisher),
      description: String(description),
    }, withQuoted(opts.quoted));

  // ═════════════════════ NEWSLETTER (CANAIS) ═════════════════════════
  E.newsletter = {
    // Texto simples — sendMessage funciona para texto
    texto: (jid, text) => send(jid, { text: String(text) }),

    // Mídia em canal — requer generateWAMessage + relayMessage
    midia: async (canalJid, payload) => {
      
      const fullMsg = await generateWAMessage(canalJid, {
        ...Object.fromEntries(
          Object.entries(payload).map(([k, v]) =>
            ["image","video","audio","sticker","document"].includes(k)
              ? [k, normMedia(v)]
              : [k, v]
          )
        ),
      }, {
        upload:    conn.waUploadToServer,
        userJid:   conn.user?.id,
        messageId: generateMessageIDV2(conn.user?.id),
      });
      await conn.relayMessage(canalJid, fullMsg.message, { messageId: fullMsg.key.id });
      return fullMsg;
    },

    criar:          (nome, desc)        => conn.newsletterCreate(nome, desc),
    seguir:         (jid)               => conn.newsletterFollow(jid),
    deixar:         (jid)               => conn.newsletterUnfollow(jid),
    silenciar:      (jid)               => conn.newsletterMute(jid),
    dessilenciar:   (jid)               => conn.newsletterUnmute(jid),
    metadata:       (tipo, id)          => conn.newsletterMetadata(tipo, id),
    setNome:        (jid, nome)         => conn.newsletterUpdateName(jid, nome),
    setDescricao:   (jid, desc)         => conn.newsletterUpdateDescription(jid, desc),
    setFoto:        (jid, buffer)       => conn.newsletterUpdatePicture(jid, buffer),
    removerFoto:    (jid)               => conn.newsletterRemovePicture(jid),
    reagir:         (jid, serverId, emoji) => conn.newsletterReactMessage(jid, serverId, emoji),
    mensagens:      (jid, count = 30)   => conn.newsletterFetchMessages(jid, count, 0, 0),
    adminCount:     (jid)               => conn.newsletterAdminCount(jid),
    trocarDono:     (jid, novoJid)      => conn.newsletterChangeOwner(jid, novoJid),
    rebaixar:       (jid, usuarioJid)   => conn.newsletterDemote(jid, usuarioJid),
    deletar:        (jid)               => conn.newsletterDelete(jid),
    seguidores:     (jid)               => conn.newsletterSubscribers(jid),
  };

  // ═════════════════════ AI RICH (classe wrapper) ════════════════════
  // Atalho para uso da AIRich sem precisar importar direto do Baileys.
  // IMPORTANTE: mantém a MESMA instância `msg` durante toda a cadeia de
  // .addText()/.addCode()/.addTable()/.addList() — criar uma instância
  // nova a cada chamada (como era antes) descartava tudo que já tinha
  // sido adicionado, e só a última parte ia pro .send().
  E.aiRich = (jid, quoted) => {
    const AIRich = getAIRich();
    if (!AIRich) {
      throw new Error("AIRich indisponível neste ambiente. O módulo MB.cjs do Baileys depende de componentes opcionais não instalados.");
    }

    const msg = new AIRich(conn);
    // addText/addCode/addTable/send são os únicos métodos garantidos pela
    // classe AIRich (ver doc, seção 11 — MessageBuilder). addList NÃO faz
    // parte dessa API documentada; exigir ele aqui derrubava o builder
    // inteiro (e caía pro texto puro) sempre que essa versão do Baileys
    // não o expõe, mesmo addList nunca sendo usado pelo pipeline real
    // (segmentarRespostaIA só gera texto/código/tabela).
    const metodosEsperados = ["addText", "addCode", "addTable", "send"];
    const faltando = metodosEsperados.filter((m) => typeof msg[m] !== "function");
    if (faltando.length) {
      throw new Error(`AIRich sem os métodos esperados nessa versão do Baileys: ${faltando.join(", ")}.`);
    }

    const builder = {
      addText:  (text)           => { msg.addText(text);          return builder; },
      addCode:  (language, code) => { msg.addCode(language, code); return builder; },
      addTable: (rows)           => { msg.addTable(rows);          return builder; },
      addList:  (items)          => {
        if (typeof msg.addList !== "function") {
          throw new Error("AIRich.addList indisponível nessa versão do Baileys.");
        }
        msg.addList(items);
        return builder;
      },
      send:     ()               => msg.send(jid, quoted ? { quoted: withQuoted(quoted) } : undefined),
      _raw:     msg,
    };
    return builder;
  };

  // ═════════════════════ GRUPO ════════════════════════════════════════
  E.grupo = {
    criar:        (nome, participantes = [])         => conn.groupCreate(nome, participantes),
    metadata:     (jid)                              => conn.groupMetadata(jid),
    adicionar:    (jid, jids)                        => conn.groupParticipantsUpdate(jid, jids, "add"),
    remover:      (jid, jids)                        => conn.groupParticipantsUpdate(jid, jids, "remove"),
    promover:     (jid, jids)                        => conn.groupParticipantsUpdate(jid, jids, "promote"),
    rebaixar:     (jid, jids)                        => conn.groupParticipantsUpdate(jid, jids, "demote"),
    nome:         (jid, novo)                        => conn.groupUpdateSubject(jid, novo),
    descricao:    (jid, nova)                        => conn.groupUpdateDescription(jid, nova),
    link:         async (jid)                        => `https://chat.whatsapp.com/${await conn.groupInviteCode(jid)}`,
    revogarLink:  (jid)                              => conn.groupRevokeInvite(jid),
    entrarPorCodigo: (code)                          => conn.groupAcceptInvite(code),
    infoPorLink:  (code)                             => conn.groupGetInviteInfo(code),
    setAnnounce:  (jid, somenteAdm = true)           => conn.groupSettingUpdate(jid, somenteAdm ? "announcement" : "not_announcement"),
    setLocked:    (jid, locked = true)               => conn.groupSettingUpdate(jid, locked ? "locked" : "unlocked"),
    addMode:      (jid, todosPodem = true)           => conn.groupMemberAddMode(jid, todosPodem ? "all_member_add" : "admin_add"),
    aprovacao:    (jid, on = true)                   => conn.groupJoinApprovalMode(jid, on ? "on" : "off"),
    sair:         (jid)                              => conn.groupLeave(jid),
    solicitacoes: (jid)                              => conn.groupRequestParticipantsList(jid),
    aprovar:      (jid, jids)                        => conn.groupRequestParticipantsUpdate(jid, jids, "approve"),
    rejeitar:     (jid, jids)                        => conn.groupRequestParticipantsUpdate(jid, jids, "reject"),
  };

  // ═════════════════════ CHAT / LEITURA ═══════════════════════════════
  E.chat = {
    arquivar:    (jid, msg)            => conn.chatModify({ archive: true,  lastMessages: [msg] }, jid),
    desarquivar: (jid, msg)            => conn.chatModify({ archive: false, lastMessages: [msg] }, jid),
    naoLida:     (jid, msg)            => conn.chatModify({ markRead: false, lastMessages: [msg] }, jid),
    mutar:       (jid, ms)             => conn.chatModify({ mute: Number(ms) }, jid),
    desmutar:    (jid)                 => conn.chatModify({ mute: null }, jid),
    fixar:       (jid, on = true)      => conn.chatModify({ pin: !!on }, jid),
    limpar:      (jid, msgs = [])      => conn.chatModify({ clear: { messages: msgs } }, jid),
    deletar:     (jid, msg)            => conn.chatModify({ delete: true, lastMessages: [msg] }, jid),
    lerMsg:      (keys = [])           => conn.readMessages(keys),
  };

  // ═════════════════════ PERFIL / BLOQUEIO / CONTATOS ════════════════
  E.perfil = {
    foto:        (jid)                 => conn.profilePictureUrl(jid, "image").catch(() => null),
    setFoto:     (jid, buffer)         => conn.updateProfilePicture(jid, buffer),
    removerFoto: (jid)                 => conn.removeProfilePicture(jid),
    setStatus:   (texto)               => conn.updateProfileStatus(String(texto)),
    setNome:     (nome)                => conn.updateProfileName(String(nome)),
    verStatus:   (jid)                 => conn.fetchStatus(jid),
  };

  E.bloqueio = {
    bloquear:    (jid)                 => conn.updateBlockStatus(jid, "block"),
    desbloquear: (jid)                 => conn.updateBlockStatus(jid, "unblock"),
    lista:       ()                    => conn.fetchBlocklist(),
  };

  E.contato = {
    salvar:   ({ jid, notify })        => conn.addOrEditContact({ jid, notify }),
    remover:  (jid)                    => conn.removeContact(jid),
  };

  // ═════════════════════ PRIVACIDADE ═════════════════════════════════
  E.privacidade = {
    ultimoVisto:        (v) => conn.updateLastSeenPrivacy(v),         // all|contacts|contact_blacklist|none
    online:             (v) => conn.updateOnlinePrivacy(v),           // all|match_last_seen
    fotoPerfil:         (v) => conn.updateProfilePicturePrivacy(v),
    status:             (v) => conn.updateStatusPrivacy(v),
    confirmacaoLeitura: (v) => conn.updateReadReceiptsPrivacy(v),     // all|none
    adicaoGrupos:       (v) => conn.updateGroupsAddPrivacy(v),
    chamadas:           (v) => conn.updateCallPrivacy(v),
    previewLinks:       (v) => conn.updateDisableLinkPreviewsPrivacy(v),
    desaparecimento:    (s) => conn.updateDefaultDisappearingMode(Number(s)),
  };

  // ═════════════════════ LABELS / FAVORITO ═══════════════════════════
  E.label = {
    criar:           ({ id, name, color = 1 }) => conn.addLabel({ id: String(id), name: String(name), color }),
    adicionarChat:   (jid, id)                 => conn.addChatLabel(jid, String(id)),
    removerChat:     (jid, id)                 => conn.removeChatLabel(jid, String(id)),
    adicionarMsg:    (jid, msgId, id)          => conn.addMessageLabel(jid, msgId, String(id)),
    removerMsg:      (jid, msgId, id)          => conn.removeMessageLabel(jid, msgId, String(id)),
    favoritar:       (jid, keys, on = true)    => conn.star(jid, keys, !!on),
  };

  // ═════════════════════ PRESENÇA ════════════════════════════════════
  E.presenca = {
    enviar:     (tipo, jid) => conn.sendPresenceUpdate(tipo, jid), // available|unavailable|composing|recording|paused
    digitando:  (jid)       => conn.sendPresenceUpdate("composing", jid),
    gravando:   (jid)       => conn.sendPresenceUpdate("recording", jid),
    online:     (jid)       => conn.sendPresenceUpdate("available", jid),
    offline:    (jid)       => conn.sendPresenceUpdate("unavailable", jid),
    pausar:     (jid)       => conn.sendPresenceUpdate("paused", jid),
    inscrever:  (jid)       => conn.presenceSubscribe(jid),
  };

  // socket cru para usos avançados
  E.raw = send;
  E.conn = conn;

  // ═════════════════════ NOVIDADES v1.0.7 ═════════════════════════════

  // ── MessageBuilder (Button / ButtonV2 / Carousel / AIRich) ──
  E.mb = () => {
    const mod = loadMB() || {};
    return {
      Button:   mod.Button   ? new mod.Button(conn)   : null,
      ButtonV2: mod.ButtonV2 ? new mod.ButtonV2(conn) : null,
      Carousel: mod.Carousel ? new mod.Carousel(conn) : null,
      AIRich:   mod.AIRich   ? new mod.AIRich(conn)   : null,
    };
  };

  // ── Username @user → JID ──
  E.username = {
    is:      (u) => (typeof isUsername === "function" ? isUsername(u) : /^@[a-z0-9._]+$/i.test(String(u))),
    resolve: async (u) => {
      if (typeof resolveUsername !== "function") return null;
      return resolveUsername(String(u), conn.onWhatsApp?.bind(conn));
    },
    enviar: async (u, content, opts = {}) => {
      const jid = await E.username.resolve(u);
      if (!jid) throw new Error(`Username não resolvido: ${u}`);
      return send(jid, content, withQuoted(opts.quoted));
    },
  };

  // ── LID / JID cache ──
  E.lid = {
    resolverViaGrupo: (groupJid, lid) =>
      typeof resolveLidPhoneFromGroup === "function" ? resolveLidPhoneFromGroup(conn, groupJid, lid) : null,
    normalizar:       (j) => (sharedLidPhoneCache?.getPhoneForLid?.(j)) || j,
    telefonePara:     (lid) => sharedLidPhoneCache?.getPhoneForLid?.(lid) || null,
    lidPara:          (tel) => sharedLidPhoneCache?.getLidForPhone?.(tel) || null,
    set:              (lid, tel) => sharedLidPhoneCache?.set?.(lid, tel),
    tamanhoCache:     () => sharedLidPhoneCache?.size ?? 0,
  };

  // ── Utilitários de mensagem ──
  E.util = {
    getName:                     (m, contactStore) => (typeof getName === "function" ? getName(m, contactStore) : (m?.pushName || "Usuário")),
    getDevice:                   (msgId) => (typeof getDevice === "function" ? getDevice(msgId) : "unknown"),
    agregarVotosEnquete:         (poll, updates) => (typeof getAggregateVotesInPollMessage === "function"
      ? getAggregateVotesInPollMessage({ message: poll?.message, pollUpdates: updates })
      : []),
  };

  // ── Bad MAC (sessões Signal corrompidas) ──
  E.badMac = {
    isBadMac:    (err) => badMacHandler?.isBadMacError?.(err) ?? false,
    handle:      (err, ctx = "geral") => badMacHandler?.handleError?.(err, ctx),
    limparSess:  () => badMacHandler?.clearProblematicSessionFiles?.(),
  };

  // ── Payment Guard (anti-fraude stealth) ──
  E.payGuard = (opts = {}) => {
    if (typeof bindPaymentGuard !== "function") return null;
    return bindPaymentGuard(conn, {
      isPaymentMessage: opts.isPaymentMessage || (() => false),
      recordEnvelope:   opts.recordEnvelope   || (() => {}),
      treatDecryptFailureAsSuspicious: opts.treatDecryptFailureAsSuspicious ?? true,
      onDetect: opts.onDetect || (() => {}),
    });
  };

  // ── Scheduler de mensagens ──
  E.agendador = (() => {
    if (typeof createMessageScheduler !== "function") return null;
    return createMessageScheduler(
      (jid, content) => conn.sendMessage(jid, content),
      {
        onSent:   (s, msg) => {},
        onFailed: (s, err) => {},
      }
    );
  })();

  // ── Pareamento com código customizado (8 chars alfanuméricos) ──
  E.pairingCode = (numero, custom) => {
    const num = String(numero).replace(/\D/g, "");
    return custom
      ? conn.requestPairingCode(num, String(custom).toUpperCase().slice(0, 8))
      : conn.requestPairingCode(num);
  };

  // ── Fixar / Desfixar (v1.0.7 syntax oficial) ──
  E.pinV2   = (jid, key) => send(jid, { pin: key, type: 1 });
  E.unpinV2 = (jid, key) => send(jid, { pin: key, type: 2 });

  // ── WhatsApp Flows (formulários) ──
  E.flow = (jid, {
    body = "Preencha o formulário.",
    flowId,
    flowCta = "__localize:FLOWS_SIGN_UP_BUTTON_TITLE",
    flowAction = "navigate",
    flowToken = "T0ZGRVJfU0lHTlVQ",
    screen = "contact_details",
    data = {},
  } = {}, opts = {}) => {
    if (typeof generateWAMessageFromContent !== "function") throw new Error("generateWAMessageFromContent indisponível");
    const msg = generateWAMessageFromContent(jid, {
      viewOnceMessage: {
        message: {
          messageContextInfo: { deviceListMetadata: {}, deviceListMetadataVersion: 2 },
          interactiveMessage: {
            body: { text: String(body) },
            nativeFlowMessage: {
              buttons: [{
                name: "galaxy_message",
                buttonParamsJson: JSON.stringify({
                  flow_message_version: "4",
                  flow_id: String(flowId),
                  flow_action_payload: { screen: String(screen), data },
                  flow_cta: String(flowCta),
                  flow_action: String(flowAction),
                  flow_token: String(flowToken),
                }),
              }],
              messageParamsJson: "{}",
            },
          },
        },
      },
    }, { userJid: conn.user?.id, ...(opts.quoted ? { quoted: withQuoted(opts.quoted) } : {}) });
    return conn.relayMessage(jid, msg.message, { messageId: msg.key.id });
  };

  // ── Parser de resposta de Flow ──
  E.flowParseResponse = (m) => {
    const nfr = m?.message?.interactiveResponseMessage?.nativeFlowResponseMessage;
    if (nfr?.name !== "galaxy_message" || !nfr?.paramsJson) return null;
    let parsed; try { parsed = JSON.parse(nfr.paramsJson); } catch { return null; }
    if (!parsed?.wa_flow_response_params) return null;
    const flowId  = parsed.wa_flow_response_params.flow_id;
    let screens = [];
    try { screens = JSON.parse(parsed.wa_flow_response_params.response_message).screens || []; } catch {}
    const campos = {};
    for (const scr of screens) {
      for (const comp of (scr.components || [])) {
        if (comp.name && comp.value !== undefined && comp.value !== "") campos[comp.name] = comp.value;
      }
    }
    return { flowId, campos };
  };

  // ── GroupStatusMessageV2 (status em grupo, com Close Friends) ──
  async function _groupStatusV2Send(jid, innerMessage, opts) {
    const messageSecret = crypto.randomBytes(32);
    const msg = generateWAMessageFromContent(jid, {
      messageContextInfo: { messageSecret },
      groupStatusMessageV2: {
        message: {
          ...innerMessage,
          messageContextInfo: { messageSecret },
        },
      },
    }, opts?.quoted ? { quoted: withQuoted(opts.quoted) } : {});
    await conn.relayMessage(jid, msg.message, { messageId: msg.key.id });
    return msg;
  }

  E.groupStatusV2 = {
    texto: (jid, texto, { closeFriends = false } = {}, opts = {}) => {
      const contextInfo = { isGroupStatus: true };
      if (closeFriends) contextInfo.statusAudienceMetadata = { audienceType: 1 };
      return _groupStatusV2Send(jid, {
        extendedTextMessage: { text: String(texto), contextInfo },
      }, opts);
    },
    imagem: async (jid, image, { caption = "", closeFriends = false } = {}, opts = {}) => {
      if (typeof prepareWAMessageMedia !== "function") throw new Error("prepareWAMessageMedia indisponível");
      const prep = await prepareWAMessageMedia({ image: normMedia(image) }, { upload: conn.waUploadToServer });
      const contextInfo = { isGroupStatus: true };
      if (closeFriends) contextInfo.statusAudienceMetadata = { audienceType: 1 };
      return _groupStatusV2Send(jid, {
        imageMessage: { ...prep.imageMessage, caption: String(caption), contextInfo },
      }, opts);
    },
    video: async (jid, video, { caption = "", closeFriends = false } = {}, opts = {}) => {
      if (typeof prepareWAMessageMedia !== "function") throw new Error("prepareWAMessageMedia indisponível");
      const prep = await prepareWAMessageMedia({ video: normMedia(video) }, { upload: conn.waUploadToServer });
      const contextInfo = { isGroupStatus: true };
      if (closeFriends) contextInfo.statusAudienceMetadata = { audienceType: 1 };
      return _groupStatusV2Send(jid, {
        videoMessage: { ...prep.videoMessage, caption: String(caption), contextInfo },
      }, opts);
    },
    audio: async (jid, audio, { closeFriends = false, mimetype = "audio/mp4" } = {}, opts = {}) => {
      if (typeof prepareWAMessageMedia !== "function") throw new Error("prepareWAMessageMedia indisponível");
      const prep = await prepareWAMessageMedia({ audio: normMedia(audio), mimetype }, { upload: conn.waUploadToServer });
      const contextInfo = { isGroupStatus: true };
      if (closeFriends) contextInfo.statusAudienceMetadata = { audienceType: 1 };
      return _groupStatusV2Send(jid, {
        audioMessage: { ...prep.audioMessage, contextInfo },
      }, opts);
    },
  };

  // ── Rejeitar chamadas rapidamente ──
  E.rejeitarChamada = (callId, callFrom) => conn.rejectCall?.(callId, callFrom);

  // ── Newsletter — envio de mídia (relay direto para canal) ──
  if (!E.newsletter) E.newsletter = {};
  E.newsletter.midia = async (canalJid, content) => {
    if (typeof generateWAMessage !== "function") throw new Error("generateWAMessage indisponível");
    const full = await generateWAMessage(canalJid, content, {
      upload:    conn.waUploadToServer,
      userJid:   conn.user?.id,
      messageId: generateMessageIDV2(conn.user?.id),
    });
    await conn.relayMessage(canalJid, full.message, { messageId: full.key.id });
    return full;
  };

  return E;
}

export default criarEnvio;
export { criarEnvio };
