import { getConfig, setConfig } from "../banco/db.js";
import { logger } from "../ferramentas/logger.js";

// ════════════════════════════════════════════════════════════════════ \\
//   RAYSSA MD — ajudantes/botoes.js  (v8.0 — @systemzero/baileys)  \\
//                                                                     \\
//   Formato correto para hzxx.handleInteractive:                      \\
//   interactiveMessage: {                                             \\
//     title (string), footer (string),                                \\
//     buttons: [{ name, buttonParamsJson }],                          \\
//     nativeFlowMessage, header, image, thumbnail                     \\
//   }                                                                 \\
// ════════════════════════════════════════════════════════════════════ \\




// ─── Ativo/inativo ┣━━━━━━━━━━━━━━
function botoesAtivos() {
  return getConfig("botoes_ativo", "on") !== "off";
}
function setBotoesAtivos(on) {
  setConfig("botoes_ativo", on ? "on" : "off");
}

// ─── Builders de botões (formato interno do bot) ┣━━━━━━━━━━━━━━
const btn = {
  quick(text, id) {
    return { text: String(text || "Botão"), id: String(id || "") };
  },
  url(text, url, useWebview = false) {
    const b = { text: String(text || "Abrir link"), url: String(url || "") };
    if (useWebview) b.useWebview = true;
    return b;
  },
  copy(text, code) {
    return { text: String(text || "Copiar"), copy: String(code || "") };
  },
  call(text, phone) {
    return { text: String(text || "Ligar"), call: String(phone || "").replace(/\D/g, "") };
  },
  lista(titulo, secoes) {
    return {
      text: String(titulo || "Selecionar"),
      sections: (secoes || [])
        .map((s) => ({
          title: s.title || s.name || "Opções",
          highlight_label: s.highlight_label || "",
          rows: (s.rows || s.options || [])
            .map((o) => ({
              header:      o.header      || "",
              title:       o.title       || o.name || "Opção",
              description: o.description || o.body || "",
              id:          o.id          || o.command || o.rowId || "",
            }))
            .filter((o) => o.id),
        }))
        .filter((s) => s.rows.length),
    };
  },
};

// ─── Normaliza botão de qualquer formato para o formato interno ───────
function normalizarBotao(b) {
  if (!b || typeof b !== "object") return null;

  if (b.text !== undefined) {
    if (b.sections)            return btn.lista(b.text, b.sections);
    if (b.id    !== undefined) return btn.quick(b.text, b.id);
    if (b.url)                 return btn.url(b.text, b.url, b.useWebview);
    if (b.copy)                return btn.copy(b.text, b.copy);
    if (b.call)                return btn.call(b.text, b.call);
  }

  if (b.name && b.buttonParamsJson !== undefined) {
    let p = {};
    try { p = JSON.parse(b.buttonParamsJson || "{}"); } catch {}
    if (b.name === "quick_reply")   return btn.quick(p.display_text || "Botão", p.id || "");
    if (b.name === "cta_url")       return btn.url(p.display_text || "Link", p.url || "");
    if (b.name === "cta_copy")      return btn.copy(p.display_text || "Copiar", p.copy_code || "");
    if (b.name === "cta_call")      return btn.call(p.display_text || "Ligar", p.phone_number || "");
    if (b.name === "single_select") {
      const sp = JSON.parse(b.buttonParamsJson || "{}");
      return btn.lista(sp.title || "Selecionar", sp.sections || []);
    }
    return null;
  }

  const tipo  = String(b.type || b.tipo || "cmd").toLowerCase();
  const texto = b.text || b.title || b.display_text || "Botão";
  if (["cmd", "command", "quick", "quick_reply", "reply"].includes(tipo))
    return btn.quick(texto, b.command || b.id || "");
  if (["list", "lista", "single_select"].includes(tipo))
    return btn.lista(texto, b.sections || []);
  if (["url", "link", "cta_url"].includes(tipo))
    return btn.url(texto, b.url || b.link || b.command || "");
  if (["copy", "copy_text", "cta_copy"].includes(tipo))
    return btn.copy(texto, b.code || b.copy_code || b.command || "");
  if (["call", "phone", "cta_call"].includes(tipo))
    return btn.call(texto, b.phone || b.phone_number || "");

  return null;
}

function normalizarBotoes(arr = []) {
  return (arr || []).map(normalizarBotao).filter(Boolean);
}

// ─── Converte botão interno → proto buttonParamsJson (formato hzxx) ───
function _botaoParaProto(b) {
  if (b.sections) {
    return {
      name: "single_select",
      buttonParamsJson: JSON.stringify({
        title: b.text,
        sections: b.sections.map((s) => ({
          title: s.title || "",
          highlight_label: s.highlight_label || "",
          rows: (s.rows || []).map((r) => ({
            header:      r.header      || "",
            title:       r.title       || "",
            description: r.description || "",
            id:          r.id          || "",
          })),
        })),
      }),
    };
  }
  if (b.id !== undefined) {
    return {
      name: "quick_reply",
      buttonParamsJson: JSON.stringify({
        display_text: b.text || "Botão",
        id: b.id || "",
      }),
    };
  }
  if (b.url) {
    return {
      name: "cta_url",
      buttonParamsJson: JSON.stringify({ display_text: b.text, url: b.url, merchant_url: b.url }),
    };
  }
  if (b.copy) {
    return {
      name: "cta_copy",
      buttonParamsJson: JSON.stringify({ display_text: b.text, copy_code: b.copy }),
    };
  }
  if (b.call) {
    return {
      name: "cta_call",
      buttonParamsJson: JSON.stringify({ display_text: b.text, phone_number: b.call }),
    };
  }
  return null;
}

// ─── Fallback texto ┣━━━━━━━━━━━━━━
function _textoFallback(body, botoes) {
  const linhas = [String(body || "").trim()];
  if (botoes.length) {
    linhas.push("", "🩷 *Opções:*");
    for (const b of botoes) {
      if (b.sections) {
        linhas.push(`• 〘 ${b.text || "Menu"} 〙:`);
        for (const sec of b.sections || [])
          for (const r of sec.rows || [])
            linhas.push(`   – ${r.title}  →  \`${r.id}\``);
      } else if (b.url)  linhas.push(`• ${b.text}  →  ${b.url}`);
      else if (b.copy)   linhas.push(`• ${b.text}  →  copiar: \`${b.copy}\``);
      else if (b.call)   linhas.push(`• ${b.text}  →  ☎️ ${b.call}`);
      else if (b.id !== undefined) linhas.push(`• ${b.text}  →  \`${b.id}\``);
    }
  }
  return linhas.join("\n");
}

// ─── Envio principal (formato correto para @systemzero/baileys hzxx) ──
async function enviarBotoes(ctx, opts = {}) {
  const conn = ctx.conn;
  const from = ctx.from || ctx.jid;
  const msg  = ctx.msg;

  const botoes     = normalizarBotoes(opts.botoes || opts.buttons || []);
  const bodyText   = String(opts.body || opts.text || opts.caption || "");
  const footerText = String(opts.footer || "🩷 Rayssa MD");
  const mentions   = Array.isArray(opts.mentions) ? opts.mentions : [];
  const quotedOpt  = msg ? { quoted: msg } : {};

  if (!conn || !from) { logger?.warn?.("[BOTOES] conn/from ausente"); return false; }
  if (!botoes.length) { logger?.warn?.("[BOTOES] nenhum botão válido"); return false; }

  // ── Estratégia A: interactiveMessage (formato hzxx/@systemzero/baileys) ──
  // Este formato faz o WhatsApp devolver interactiveResponseMessage no clique,
  // com o id dentro de nativeFlowResponseMessage.paramsJson — que os interceptores lêem.
  try {
    const protoButtons = botoes.map(_botaoParaProto).filter(Boolean);

    const interactivePayload = {
      title:   bodyText,
      footer:  footerText,
      buttons: protoButtons,
    };

    if (opts.image || opts.imageUrl) {
      interactivePayload.image = opts.image || { url: opts.imageUrl };
    } else if (opts.thumbnail) {
      interactivePayload.thumbnail = opts.thumbnail;
    }

    if (opts.header) {
      interactivePayload.header = opts.header;
    }

    if (mentions.length) {
      interactivePayload.contextInfo = { mentionedJid: mentions };
    }

    await conn.sendMessage(from, { interactiveMessage: interactivePayload }, quotedOpt);
    return true;
  } catch (e) {
    logger?.warn?.(`[BOTOES] interactiveMessage falhou: ${e.message}`);
  }

  // ── Estratégia B: fallback texto formatado ┣━━━━━━━━━━━━━━
  try {
    await conn.sendMessage(from, { text: _textoFallback(bodyText, botoes), mentions }, quotedOpt);
  } catch (e) {
    logger?.warn?.(`[BOTOES] fallback texto falhou: ${e.message}`);
    return false;
  }
  return true;
}

// ─── Carrossel ┣━━━━━━━━━━━━━━
async function enviarCarrossel(ctx, opts = {}) {
  const conn = ctx.conn;
  const from = ctx.from || ctx.jid;
  const msg  = ctx.msg;

  if (!conn || !from) { logger?.warn?.("[CARROSSEL] conn/from ausente"); return false; }
  if (!opts.cards?.length) { logger?.warn?.("[CARROSSEL] nenhum card"); return false; }

  try {
    const cards = opts.cards.map((card) => {
      const protoButtons = normalizarBotoes(card.botoes || card.buttons || card.nativeFlow || [])
        .map(_botaoParaProto).filter(Boolean);

      const c = {
        body:   { text: card.body || card.caption || "" },
        footer: { text: card.footer || opts.footer || "🩷 Rayssa MD" },
        nativeFlowMessage: { buttons: protoButtons, messageParamsJson: "" },
        header: { hasMediaAttachment: false },
      };

      if (card.image || card.imageUrl) {
        c.header = {
          hasMediaAttachment: true,
          imageMessage: card.image || { url: card.imageUrl },
        };
      }
      if (card.title) {
        c.header.title    = card.title;
        c.header.subtitle = card.subtitle || "";
      }
      return c;
    });

    await conn.sendMessage(from, {
      interactiveMessage: {
        body:   { text: opts.body || "" },
        footer: { text: opts.footer || "🩷 Rayssa MD" },
        header: { hasMediaAttachment: false },
        carouselMessage: { cards },
      },
    }, { quoted: msg });
    return true;
  } catch (e) {
    logger?.warn?.(`[CARROSSEL] falhou: ${e.message}`);
    const linhas = [String(opts.body || "").trim(), ""];
    for (const card of opts.cards || []) {
      linhas.push(`*${card.title || ""}*`);
      if (card.body || card.caption) linhas.push(card.body || card.caption);
      for (const b of normalizarBotoes(card.botoes || card.buttons || [])) {
        if (b.id  !== undefined) linhas.push(`› ${b.text}  →  \`${b.id}\``);
        if (b.url)               linhas.push(`› ${b.text}  →  ${b.url}`);
      }
      linhas.push("");
    }
    try { await conn.sendMessage(from, { text: linhas.join("\n") }, { quoted: msg }); } catch {}
    return false;
  }
}

// ─── Compat com código legado ┣━━━━━━━━━━━━━━
async function sendButton(from, conteudo = {}, conn, botoes = [], quoted) {
  return enviarBotoes(
    { conn, from, jid: from, msg: quoted,
      autorJid: quoted?.key?.participant || quoted?.key?.remoteJid || from },
    {
      body:     conteudo.text || conteudo.caption || "",
      footer:   conteudo.footer || "🩷 Rayssa MD",
      mentions: conteudo.mentions || [],
      image:    conteudo.image,
      title:    conteudo.title,
      subtitle: conteudo.subtitle,
      botoes,
    }
  );
}

async function EnvButton(from, textos = [], conn, botoes = [], quoted) {
  const [body, footer] = Array.isArray(textos) ? textos : [String(textos || ""), ""];
  return sendButton(
    from,
    { text: body, footer },
    conn,
    botoes.map((b) => ({ ...b, type: b.type || "cmd" })),
    quoted
  );
}

// ─── Bottom Sheet (nativeFlowMessage) ┣━━━━━━━━━━━━━━
// Igual ao padrão do menu.js e play.js:
// nativeFlowMessage com bottom_sheet + single_select + cta_url canal Rayssa
//
// opts = {
//   body        : string  (título/corpo da mensagem)
//   footer      : string  (rodapé)
//   listTitle   : string  (título do botão que abre a lista)
//   sections    : [ { title, rows: [{ title, description, id }] } ]
//   extraButtons: [ { name, buttonParamsJson } ]  (quick_reply, cta_copy etc.)
//   image       : Buffer | { url }  (opcional)
//   thumbnail   : Buffer | { url }  (opcional)
//   contextInfo : object (opcional)
//   listLabel   : string  (label do bottom_sheet — padrão "Opções")
//   btnLabel    : string  (label do botão — padrão "Selecionar")
//   inThreadLimit: number (padrão 1)
// }
const CANAL_RAYSSA = 'https://whatsapp.com/channel/0029VbCgMKaJf05bWO0Twd19';

async function enviarBottomSheet(ctx, opts = {}) {
  const conn = ctx.conn;
  const from = ctx.jid || ctx.from;
  const msg  = ctx.msg;

  if (!conn || !from) { logger?.warn?.('[BOTTOM_SHEET] conn/from ausente'); return false; }

  const bodyText   = String(opts.body   || opts.text   || '');
  const footerText = String(opts.footer || '🩷 Rayssa MD');
  const listTitle  = String(opts.listTitle || 'Selecionar');
  const sections   = opts.sections || [];
  const listLabel  = String(opts.listLabel  || 'Opções');
  const btnLabel   = String(opts.btnLabel   || 'Selecionar');
  const inThread   = Number(opts.inThreadLimit ?? 1);

  const nativeButtons = [
    { name: 'single_select', buttonParamsJson: JSON.stringify({ title: listTitle, sections }) },
    { name: 'cta_url', buttonParamsJson: JSON.stringify({ display_text: '📢 Canal Rayssa MD', url: CANAL_RAYSSA }) },
    ...(opts.extraButtons || []),
  ];

  const interactivePayload = {
    title:  bodyText,
    footer: footerText,
    nativeFlowMessage: {
      messageParamsJson: JSON.stringify({
        bottom_sheet: { in_thread_buttons_limit: inThread, list_title: listLabel, button_title: btnLabel },
      }),
      buttons: nativeButtons,
    },
  };

  if (opts.image)     interactivePayload.image     = opts.image;
  if (opts.thumbnail) interactivePayload.thumbnail = opts.thumbnail;
  if (opts.contextInfo) interactivePayload.contextInfo = opts.contextInfo;

  try {
    await conn.sendMessage(from, { interactiveMessage: interactivePayload }, { quoted: msg });
    return true;
  } catch (e) {
    logger?.warn?.(`[BOTTOM_SHEET] falhou: ${e.message}`);
    // Fallback texto
    const linhas = [bodyText.trim(), '', '🩷 *Opções:*'];
    for (const sec of sections) {
      if (sec.title) linhas.push(`*${sec.title}*`);
      for (const r of sec.rows || [])
        linhas.push(`  • ${r.title}${r.description ? '  — ' + r.description : ''}  →  \`${r.id}\``);
    }
    linhas.push('', `📢 Canal: ${CANAL_RAYSSA}`);
    try { await conn.sendMessage(from, { text: linhas.join('\n') }, { quoted: msg }); } catch {}
    return false;
  }
}

export { botoesAtivos, setBotoesAtivos, enviarBotoes, enviarBottomSheet, sendButton, EnvButton, enviarCarrossel, normalizarBotoes, btn };

const botoesApi = {
  botoesAtivos: botoesAtivos,
  setBotoesAtivos: setBotoesAtivos,
  enviarBotoes: enviarBotoes,
  enviarBottomSheet: enviarBottomSheet,
  sendButton: sendButton,
  EnvButton: EnvButton,
  enviarCarrossel: enviarCarrossel,
  normalizarBotoes: normalizarBotoes,
  btn: btn,
};
export default botoesApi;
