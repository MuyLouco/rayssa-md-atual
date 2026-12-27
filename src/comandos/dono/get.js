import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { extractNumber } from "../../ferramentas/utils.js";
import { getMsgEvents } from "../../banco/db.js";





function formato(val, indent = 2) {
  try {
    return JSON.stringify(val, (_, v) => {
      if (v && typeof v === "object" && v.type === "Buffer" && Array.isArray(v.data))
        return `«Buffer(${v.data.length}B) 0x${Buffer.from(v.data).toString("hex").slice(0, 16)}…»`;
      if (typeof v === "string" && v.length > 120)
        return `${v.slice(0, 120)}…«+${v.length - 120}c»`;
      return v;
    }, indent) ?? String(val);
  } catch { return String(val); }
}

function truncar(txt, max = 3500) {
  const s = String(txt);
  return s.length <= max ? s : s.slice(0, max) + `\n… _(cortado em ${max} chars)_`;
}

function box(titulo, linhas) {
  const bar = "─".repeat(Math.max(0, 26 - titulo.length));
  return [`╭── 🔍 *${titulo}* ${bar}`, ...linhas.map(l => `├› ${l}`), `╰${"─".repeat(30)}`].join("\n");
}

function fmtTs(ts) {
  if (!ts) return "—";
  const n = typeof ts === "object" ? (ts.low || 0) + (ts.high || 0) * 4294967296 : Number(ts);
  if (!n || n < 1000000) return "—";
  try { return new Date(n > 100000000000 ? n : n * 1000).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" }); }
  catch { return String(n); }
}

function fmtSize(bytes) {
  if (!bytes && bytes !== 0) return "—";
  const b = typeof bytes === "object" ? (bytes.low || 0) : Number(bytes);
  if (b < 1024) return `${b} B`;
  if (b < 1048576) return `${(b / 1024).toFixed(1)} KB`;
  return `${(b / 1048576).toFixed(1)} MB`;
}

function resolverDono(gm) {
  if (!gm) return null;
  const sup = (gm.participants || []).find(p => p.admin === "superadmin");
  if (sup) return extractNumber(sup.phoneNumber || sup.id || "") || null;
  return gm.owner ? extractNumber(gm.owner) || null : null;
}

function innerMsg(msgObj) {
  if (!msgObj) return {};
  let m = msgObj;
  for (let i = 0; i < 8; i++) {
    const next =
      m?.ephemeralMessage?.message || m?.viewOnceMessage?.message ||
      m?.viewOnceMessageV2?.message || m?.viewOnceMessageV2Extension?.message ||
      m?.documentWithCaptionMessage?.message || m?.deviceSentMessage?.message ||
      m?.editedMessage?.message || m?.lottieStickerMessage?.message || null;
    if (!next || next === m) break;
    m = next;
  }
  return m;
}

function rawTypeOf(msgObj) {
  if (!msgObj) return "desconhecido";
  // Detecta apagada/editada ANTES de fazer unwrap
  if (msgObj.protocolMessage) return "protocolMessage";
  if (msgObj.editedMessage)   return "editedMessage";
  if (msgObj.reactionMessage) return "reactionMessage";
  const keys = Object.keys(innerMsg(msgObj)).filter(k => k !== "messageContextInfo");
  return keys[0] || Object.keys(msgObj)[0] || "desconhecido";
}

// Traduz tipo técnico pra label legível
function labelTipo(tipo) {
  const mapa = {
    conversation:               "texto",
    extendedTextMessage:        "texto (link/formatado)",
    imageMessage:               "imagem",
    videoMessage:               "vídeo",
    ptvMessage:                 "vídeo (bolha)",
    audioMessage:               "áudio",
    pttMessage:                 "áudio (ptt)",
    documentMessage:            "documento",
    documentWithCaptionMessage: "documento (com legenda)",
    stickerMessage:             "figurinha",
    lottieStickerMessage:       "figurinha animada (lottie)",
    contactMessage:             "contato",
    contactsArrayMessage:       "contatos (múltiplos)",
    locationMessage:            "localização",
    liveLocationMessage:        "localização ao vivo",
    pollCreationMessage:        "enquete",
    pollCreationMessageV2:      "enquete v2",
    pollCreationMessageV3:      "enquete v3",
    reactionMessage:            "reação",
    protocolMessage:            "⚠️ mensagem apagada",
    editedMessage:              "✏️ mensagem editada",
    ephemeralMessage:           "temporária",
    viewOnceMessage:            "visualizar uma vez",
    viewOnceMessageV2:          "visualizar uma vez v2",
  };
  return mapa[tipo] ? `${mapa[tipo]}  (\`${tipo}\`)` : `\`${tipo}\``;
}

function blocoMidia(inner, tipo) {
  const mapa = {
    imageMessage:    inner.imageMessage,
    videoMessage:    inner.videoMessage,
    audioMessage:    inner.audioMessage,
    pttMessage:      inner.pttMessage,
    documentMessage: inner.documentMessage,
    documentWithCaptionMessage: inner.documentWithCaptionMessage?.message?.documentMessage,
    stickerMessage:  inner.stickerMessage,
    lottieStickerMessage: inner.lottieStickerMessage?.message?.stickerMessage,
  };
  const obj = mapa[tipo];
  if (!obj) return [];
  const l = [];
  if (obj.mimetype)            l.push(`📄 *Mimetype:* \`${obj.mimetype}\``);
  if (obj.fileName)            l.push(`📁 *Arquivo:* ${obj.fileName}`);
  if (obj.fileLength)          l.push(`💾 *Tamanho:* ${fmtSize(obj.fileLength)}`);
  if (obj.width && obj.height) l.push(`📐 *Dimensões:* ${obj.width}×${obj.height}px`);
  if (obj.seconds)             l.push(`⏱️ *Duração:* ${obj.seconds}s`);
  if (obj.caption)             l.push(`💬 *Legenda:* ${String(obj.caption).slice(0, 100)}`);
  if (obj.isAnimated)          l.push(`✨ *Animada:* sim`);
  if (obj.isLottie)            l.push(`🪄 *Lottie:* sim`);
  if (obj.isGif)               l.push(`🎞️ *GIF:* sim`);
  if (obj.isViewOnce)          l.push(`👁️ *ViewOnce:* sim`);
  if (obj.directPath)          l.push(`🔗 *DirectPath:* \`${String(obj.directPath).slice(0, 80)}\``);
  if (obj.mediaKeyTimestamp)   l.push(`📅 *Media TS:* ${fmtTs(obj.mediaKeyTimestamp)}`);
  return l;
}

function blocoContato(inner) {
  const c = inner.contactMessage;
  if (!c) return [];
  const l = [`👤 *Nome:* ${c.displayName || "—"}`];
  if (c.vcard) {
    const tel = c.vcard.match(/TEL[^:]*:([^\r\n]+)/)?.[1]?.trim();
    if (tel) l.push(`📞 *Telefone:* ${tel}`);
  }
  return l;
}

function blocoLocalizacao(inner) {
  const loc = inner.locationMessage || inner.liveLocationMessage;
  if (!loc) return [];
  return [
    `📍 *Lat:* ${loc.degreesLatitude}`,
    `📍 *Lng:* ${loc.degreesLongitude}`,
    loc.name    ? `🏷️ *Local:* ${loc.name}` : null,
    loc.address ? `🏠 *Endereço:* ${loc.address}` : null,
    loc.url     ? `🔗 *URL:* ${loc.url.slice(0, 80)}` : null,
  ].filter(Boolean);
}

function blocoEnquete(inner) {
  const p = inner.pollCreationMessage || inner.pollCreationMessageV2 || inner.pollCreationMessageV3;
  if (!p) return [];
  const opts = (p.options || []).map((o, i) => `   ${i + 1}. ${o.optionName}`).join("\n");
  return [
    `📊 *Pergunta:* ${p.name || "—"}`,
    `🗳️ *Opções:*\n${opts}`,
    `🔒 *Seleção única:* ${p.selectableOptionsCount === 1 ? "sim" : "não"}`,
  ];
}

async function resolverLinkGrupo(conn, texto) {
  const m = texto.match(/chat\.whatsapp\.com\/([A-Za-z0-9_-]{10,})/);
  if (!m) return null;
  try { return await conn.groupGetInviteInfo(m[1]) || null; } catch { return null; }
}

async function resolverLinkCanal(conn, texto) {
  const m = texto.match(/whatsapp\.com\/channel\/([A-Za-z0-9_-]+)/);
  if (!m) return null;
  try {
    return await conn.newsletterMetadata("invite", m[1]).catch(() => null)
        || await conn.fetchNewsletterInfo?.(`${m[1]}@newsletter`).catch(() => null)
        || null;
  } catch { return null; }
}

// ════════════════════════════════════════════════════════
export default {
  nome:    "get",
  aliases: ["getinfo", "getquoted"],

  executar: async (ctx) => {
    if (!ctx.eDono) return ctx.reply(__rmd_wrap("👑 Este comando é exclusivo do meu dono."));

    const sub  = ctx.comandoNome;
    const conn = ctx.conn;
    const texto = ctx.texto || "";

    // ── Detecta link de grupo em qualquer modo ┣━━━━━━━━━━━━━━
    if (/chat\.whatsapp\.com\//i.test(texto)) {
      await ctx.react("⏳");
      const info = await resolverLinkGrupo(conn, texto);
      if (!info) { await ctx.react("❌"); return ctx.reply(__rmd_wrap("🩷 Não consegui resolver o link do grupo.")); }

      const parts  = info.participants || [];
      const admins = parts.filter(p => p.admin).length;
      const dono   = resolverDono(info);
      const linhas = [
        `📛 *Nome:* ${info.subject || "—"}`,
        `🆔 *JID:* \`${info.id || "—"}\``,
        `👥 *Membros:* ${parts.length}  (admins: ${admins})`,
        dono ? `👑 *Dono:* +${dono}` : null,
        `📅 *Criado em:* ${fmtTs(info.creation)}`,
        `📝 *Descrição:* ${info.desc ? String(info.desc).slice(0, 200) : "—"}`,
        `🔒 *Restrict:* ${info.restrict ? "admins apenas" : "todos"}`,
        `📢 *Announce:* ${info.announce ? "sim" : "não"}`,
        info.ephemeralDuration ? `⏱️ *Msgs temporárias:* ${info.ephemeralDuration}s` : null,
      ].filter(Boolean);

      if (parts.length > 0) {
        linhas.push(``, `👤 *Participantes (primeiros ${Math.min(parts.length, 20)}):*`);
        parts.slice(0, 20).forEach(p => {
          const num  = extractNumber(p.phoneNumber || p.id || "");
          const role = p.admin === "superadmin" ? "👑" : p.admin ? "⭐" : "👤";
          linhas.push(`${role} +${num}`);
        });
        if (parts.length > 20) linhas.push(`… e mais ${parts.length - 20} membros`);
      }

      await ctx.react("✅");
      return ctx.reply(__rmd_wrap(box("GET — GRUPO", linhas)));
    }

    // ── Detecta link de canal em qualquer modo ┣━━━━━━━━━━━━━━
    if (/whatsapp\.com\/channel\//i.test(texto)) {
      await ctx.react("⏳");
      const meta = await resolverLinkCanal(conn, texto);
      if (!meta) { await ctx.react("❌"); return ctx.reply(__rmd_wrap("🩷 Não consegui resolver o link do canal.")); }

      const linhas = [
        `📛 *Nome:* ${meta.name || meta.subject || "—"}`,
        `🆔 *JID:* \`${meta.id || "—"}\``,
        `📝 *Descrição:* ${meta.description ? String(meta.description).slice(0, 200) : "—"}`,
        `👁️ *Assinantes:* ${meta.subscriberCount ?? "—"}`,
        `✅ *Verificado:* ${meta.isOfficialBusiness ? "sim" : "não"}`,
        meta.inviteCode ? `🔗 *Convite:* https://whatsapp.com/channel/${meta.inviteCode}` : null,
      ].filter(Boolean);

      await ctx.react("✅");
      return ctx.reply(__rmd_wrap(box("GET — CANAL", linhas)));
    }

    // ── !getinfo @user ┣━━━━━━━━━━━━━━
    if (sub === "getinfo") {
      const alvo    = ctx.getAlvo?.(ctx.args) || null;
      const jidAlvo = alvo?.jid || ctx.autorJid;
      const numAlvo = alvo?.numero || ctx.autorNumber;

      const linhas = [
        `📞 *Número:* +${numAlvo}`,
        `🆔 *JID:* \`${jidAlvo}\``,
      ];

      try {
        const status = await conn.fetchStatus?.(jidAlvo);
        if (status?.status) linhas.push(`💬 *Bio:* ${String(status.status).slice(0, 150)}`);
        if (status?.setAt)  linhas.push(`📅 *Bio atualizada:* ${fmtTs(Math.floor(new Date(status.setAt).getTime() / 1000))}`);
      } catch {}

      if (ctx.eGrupo && ctx.groupMeta) {
        const p = ctx.groupMeta.participants?.find(m =>
          extractNumber(m.id || "") === numAlvo || extractNumber(m.phoneNumber || "") === numAlvo
        );
        if (p) {
          const role = p.admin === "superadmin" ? "👑 Dono" : p.admin ? "⭐ Admin" : "👤 Membro";
          linhas.push(`🏷️ *Papel no grupo:* ${role}`);
        }
      }

      return ctx.reply(__rmd_wrap(box("GET — USUÁRIO", linhas)));
    }

    // ── !get sem citação → pede pra citar ┣━━━━━━━━━━━━━━
    if (!ctx.quotedMsg) {
      return ctx.reply(__rmd_wrap(
        `╭── 🔍 *GET* ┣━━━━━━━━━━━━━━╮\n` +
        `├› *Como usar:*\n` +
        `┃\n` +
        `├› Cite uma msg  → analisa a msg\n` +
        `├› ${ctx.prefixo}get <link grupo>  → info do grupo\n` +
        `├› ${ctx.prefixo}get <link canal>  → info do canal\n` +
        `├› ${ctx.prefixo}getinfo @user     → info do usuário\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    }

    // ── !get citando → analisa SOMENTE a msg citada ───────
    const msgObj  = ctx.quotedMsg;
    const inner   = innerMsg(msgObj);
    const tipo    = rawTypeOf(msgObj);
    const ctxInfo = inner?.[tipo]?.contextInfo
                 || inner?.extendedTextMessage?.contextInfo
                 || inner?.messageContextInfo
                 || null;

    // O WhatsApp nem sempre troca a mensagem citada por um wrapper
    // editedMessage/protocolMessage. Por isso o tracker registra por ID.
    const evs = getMsgEvents(ctx.quotedId);
    const evDel = evs.find(e => e.kind === "del");
    const evEdit = evs.find(e => e.kind === "edit");

    if (evDel) {
      const linhasAp = [
        `🔖 *Tipo:* ⚠️ mensagem apagada  (evento rastreado)`,
        `🆔 *ID original:* \`${ctx.quotedId || "—"}\``,
        evDel.number ? `👤 *Autor:* +${evDel.number}` : (ctx.quotedParticipant ? `👤 *Autor:* +${ctx.quotedNumber || "—"}  (\`${ctx.quotedParticipant}\`)` : null),
        evDel.group_jid ? `🏠 *Chat:* \`${evDel.group_jid}\`` : null,
        `🕒 *Detectada em:* ${fmtTs(evDel.ts)}`,
      ].filter(Boolean);
      const rawJsonAp = `\`\`\`\n${truncar(formato(msgObj))}\n\`\`\``;
      return ctx.reply(__rmd_wrap(`${box("GET — MSG APAGADA", linhasAp)}\n\n${rawJsonAp}`));
    }

    if (evEdit) {
      const linhasEd = [
        `🔖 *Tipo:* ✏️ mensagem editada  (evento rastreado)`,
        `🔖 *Tipo atual:* ${labelTipo(tipo)}`,
        `🆔 *ID original:* \`${ctx.quotedId || "—"}\``,
        evEdit.number ? `👤 *Autor:* +${evEdit.number}` : (ctx.quotedParticipant ? `👤 *Autor:* +${ctx.quotedNumber || "—"}  (\`${ctx.quotedParticipant}\`)` : null),
        evEdit.group_jid ? `🏠 *Chat:* \`${evEdit.group_jid}\`` : null,
        `🕒 *Detectada em:* ${fmtTs(evEdit.ts)}`,
      ].filter(Boolean);
      const rawJsonEd = `\`\`\`\n${truncar(formato(msgObj))}\n\`\`\``;
      return ctx.reply(__rmd_wrap(`${box("GET — MSG EDITADA", linhasEd)}\n\n${rawJsonEd}`));
    }

    // Bloco especial para msg apagada
    if (tipo === "protocolMessage") {
      const proto = msgObj.protocolMessage;
      const apagadaId = proto?.key?.id || ctx.quotedId || "—";
      const linhasAp = [
        `🔖 *Tipo:* ⚠️ mensagem apagada  (\`protocolMessage\`)`,
        `🆔 *ID original:* \`${apagadaId}\``,
        ctx.quotedParticipant ? `👤 *Autor:* +${ctx.quotedNumber || "—"}  (\`${ctx.quotedParticipant}\`)` : null,
        ctx.quotedNome        ? `📛 *Nome:* ${ctx.quotedNome}` : null,
        proto?.type !== undefined ? `🗑️ *Proto type:* \`${proto.type}\`` : null,
      ].filter(Boolean);
      const rawJsonAp = `\`\`\`\n${truncar(formato(msgObj))}\n\`\`\``;
      return ctx.reply(__rmd_wrap(`${box("GET — MSG APAGADA", linhasAp)}\n\n${rawJsonAp}`));
    }

    // Bloco especial para msg editada
    if (tipo === "editedMessage") {
      const edited = msgObj.editedMessage?.message || {};
      const innerEd = innerMsg(edited);
      const tipoEd = Object.keys(innerEd).filter(k => k !== "messageContextInfo")[0] || "desconhecido";
      const textoEd =
        innerEd?.extendedTextMessage?.text || innerEd?.conversation ||
        innerEd?.imageMessage?.caption    || innerEd?.videoMessage?.caption || null;
      const linhasEd = [
        `🔖 *Tipo:* ✏️ mensagem editada  (\`editedMessage\`)`,
        `🔖 *Tipo interno:* ${labelTipo(tipoEd)}`,
        `🆔 *ID:* \`${ctx.quotedId || "—"}\``,
        ctx.quotedParticipant ? `👤 *Autor:* +${ctx.quotedNumber || "—"}  (\`${ctx.quotedParticipant}\`)` : null,
        ctx.quotedNome        ? `📛 *Nome:* ${ctx.quotedNome}` : null,
        textoEd ? `💬 *Texto (editado):* ${String(textoEd).slice(0, 200)}` : null,
      ].filter(Boolean);
      const rawJsonEd = `\`\`\`\n${truncar(formato(msgObj))}\n\`\`\``;
      return ctx.reply(__rmd_wrap(`${box("GET — MSG EDITADA", linhasEd)}\n\n${rawJsonEd}`));
    }

    const linhas = [
      `🔖 *Tipo:* ${labelTipo(tipo)}`,
      `🆔 *ID:* \`${ctx.quotedId || "—"}\``,
      ctx.quotedParticipant ? `👤 *Autor:* +${ctx.quotedNumber || "—"}  (\`${ctx.quotedParticipant}\`)` : null,
      ctx.quotedNome        ? `📛 *Nome:* ${ctx.quotedNome}` : null,
    ].filter(Boolean);

    // Texto
    const textoQ =
      inner?.extendedTextMessage?.text || inner?.imageMessage?.caption ||
      inner?.videoMessage?.caption     || inner?.documentMessage?.caption ||
      inner?.conversation              || null;
    if (textoQ) linhas.push(``, `💬 *Texto:* ${String(textoQ).slice(0, 200)}`);

    // Mídia
    const mBloco = blocoMidia(inner, tipo);
    if (mBloco.length) linhas.push(``, `📎 *MÍDIA*`, ...mBloco);

    // Contato
    const cBloco = blocoContato(inner);
    if (cBloco.length) linhas.push(``, `👤 *CONTATO*`, ...cBloco);

    // Localização
    const lBloco = blocoLocalizacao(inner);
    if (lBloco.length) linhas.push(``, `📍 *LOCALIZAÇÃO*`, ...lBloco);

    // Enquete
    const eBloco = blocoEnquete(inner);
    if (eBloco.length) linhas.push(``, `📊 *ENQUETE*`, ...eBloco);

    // ContextInfo
    if (ctxInfo) {
      const mentioned = (ctxInfo.mentionedJid || []).map(j => `+${extractNumber(j)}`).join(", ");
      linhas.push(...[
        ``,
        `🔎 *CONTEXT INFO*`,
        ctxInfo.stanzaId    ? `🆔 *StanzaID:* \`${ctxInfo.stanzaId}\`` : null,
        ctxInfo.participant ? `👤 *Participant:* \`${ctxInfo.participant}\`` : null,
        ctxInfo.remoteJid   ? `🏠 *RemoteJID:* \`${ctxInfo.remoteJid}\`` : null,
        mentioned           ? `📌 *Mencionados:* ${mentioned}` : null,
        ctxInfo.isForwarded ? `↪️ *Encaminhada:* sim (score: ${ctxInfo.forwardingScore})` : null,
        ctxInfo.expiration  ? `⏱️ *Expiração:* ${ctxInfo.expiration}s` : null,
        ctxInfo.businessMessageForwardInfo?.businessJid
          ? `🏢 *Business JID:* \`${ctxInfo.businessMessageForwardInfo.businessJid}\`` : null,
      ].filter(Boolean));
    }

    // JSON bruto
    const rawJson = `\`\`\`\n${truncar(formato(msgObj))}\n\`\`\``;

    return ctx.reply(__rmd_wrap(`${box("GET — MSG CITADA", linhas)}\n\n${rawJson}`));
  },
};
