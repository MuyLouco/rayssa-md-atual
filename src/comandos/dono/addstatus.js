import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { rastrearStatus } from "../../filtros/antistatus.js";
import { downloadContentFromMessage } from "../../lib/baileys.js";
import { postarStatusGrupo, extrairFlagVip } from "../../sistemas/status_helper.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/dono/addstatus.js                  \\
//   Posta como STATUS DO GRUPO (GroupStatusMessageV2):       \\
//     • Texto puro           → ${p}addstts <texto>            \\
//     • Imagem citada         → ${p}addstts (com legenda opc.)  \\
//     • Vídeo citado           → ${p}addstts (com legenda opc.)   \\
//     • Áudio citado            → ${p}addstts                      \\
//     • Texto citado (sem mídia) → ${p}addstts (reposta o texto)     \\
//                                                                      \\
//   Suporta "Amigos Próximos" (Close Friends) — só quem tem          \\
//   você como amigo próximo enxerga: adicione /vip no final,        \\
//   colado ou separado:                                            \\
//     ${p}addstts oi delicia/vip                                   \\
//     ${p}addstts oi delicia /vip                                 \\
//                                                                  \\
//   Só para o dono.                                                \\
// ════════════════════════════════════════════════════════ \\

const TAMANHO_MAX = 25 * 1024 * 1024; // 25 MB

// Acha o conteúdo relevante dentro da mensagem citada, desembrulhando
// ephemeral/viewOnce quando necessário.
function localizarConteudo(quotedMsg) {
  if (!quotedMsg || typeof quotedMsg !== "object") return null;
  const candidatos = [
    quotedMsg,
    quotedMsg.ephemeralMessage?.message,
    quotedMsg.viewOnceMessage?.message,
    quotedMsg.viewOnceMessageV2?.message,
    quotedMsg.viewOnceMessageV2Extension?.message,
  ].filter(Boolean);

  for (const c of candidatos) {
    if (c.imageMessage) return { tipo: "image", msg: c.imageMessage };
    if (c.videoMessage) return { tipo: "video", msg: c.videoMessage };
    if (c.audioMessage) return { tipo: "audio", msg: c.audioMessage };
  }

  // Sem mídia — talvez seja só texto (conversation / extendedTextMessage)
  for (const c of candidatos) {
    const texto = c.conversation || c.extendedTextMessage?.text;
    if (texto) return { tipo: "quotedText", texto };
  }

  return null;
}

export default {
  nome: "addstatus",
  aliases: ["addstts", "addstatusgp"],
  desc:
    "Posta texto, imagem, vídeo ou áudio (citado ou digitado) como status do grupo. " +
    "Adicione /vip no final pra postar só para Amigos Próximos.",
  soGrupo: true,

  executar: async (ctx) => {
    if (!ctx.eDono)
      return ctx.reply(__rmd_wrap("👑 Este comando é exclusivo do meu dono."));

    const { texto: textoArgs, closeFriends } = extrairFlagVip(ctx.args.join(" "));
    const alvo = ctx.temCitacao ? localizarConteudo(ctx.quotedMsg) : null;

    const modoTag = closeFriends ? " (💛 Amigos Próximos)" : "";

    try {
      // ── Mídia citada (imagem / vídeo / áudio) ──────────────────────
      if (alvo && (alvo.tipo === "image" || alvo.tipo === "video" || alvo.tipo === "audio")) {
        const declarado = Number(alvo.msg.fileLength || 0);
        if (declarado && declarado > TAMANHO_MAX)
          return ctx.reply(__rmd_wrap(`🩷 Mídia muito grande (${(declarado / 1024 / 1024).toFixed(1)} MB). Máx 25 MB.`));

        await ctx.react("⏳");

        const stream = await downloadContentFromMessage(alvo.msg, alvo.tipo);
        const chunks = [];
        let total = 0;
        for await (const ch of stream) {
          total += ch.length;
          if (total > TAMANHO_MAX) throw new Error("Mídia > 25 MB");
          chunks.push(ch);
        }
        const buffer = Buffer.concat(chunks);
        if (!buffer.length) throw new Error("Buffer vazio");

        const legenda = textoArgs || alvo.msg.caption || "";

        const enviado = await postarStatusGrupo(ctx.conn, ctx.jid, {
          tipo:  alvo.tipo,
          texto: legenda,
          buffer,
          mimetype: alvo.msg.mimetype,
          closeFriends,
        });

        registrarRastro(ctx, enviado?.key?.id);
        await ctx.react("✅");
        return ctx.reply(__rmd_wrap(`🩷 Status (${alvo.tipo}) do grupo enviado com sucesso!${modoTag}`));
      }

      // ── Texto digitado no próprio comando ──────────────────────────
      if (textoArgs) {
        await ctx.react("⏳");
        const enviado = await postarStatusGrupo(ctx.conn, ctx.jid, {
          tipo: "text",
          texto: textoArgs,
          closeFriends,
        });

        registrarRastro(ctx, enviado?.key?.id);
        await ctx.react("✅");
        return ctx.reply(__rmd_wrap(`🩷 Status (texto) do grupo enviado com sucesso!${modoTag}`));
      }

      // ── Citou uma mensagem só de texto, sem digitar nada ───────────
      if (alvo && alvo.tipo === "quotedText") {
        await ctx.react("⏳");
        const enviado = await postarStatusGrupo(ctx.conn, ctx.jid, {
          tipo: "text",
          texto: alvo.texto,
          closeFriends,
        });

        registrarRastro(ctx, enviado?.key?.id);
        await ctx.react("✅");
        return ctx.reply(__rmd_wrap(`🩷 Status (texto) do grupo enviado com sucesso!${modoTag}`));
      }

      // ── Nada pra postar ─────────────────────────────────────────────
      return ctx.reply(__rmd_wrap(
        `╭━━〔 📢 *ADDSTATUS* 〕━━╮\n` +
        `├› Use de um destes jeitos:\n` +
        `├› • ${ctx.prefixo}addstts <texto>\n` +
        `├› • Cite uma *imagem/vídeo/áudio* e use ${ctx.prefixo}addstts\n` +
        `├›   (legenda opcional pra imagem/vídeo)\n` +
        `├› • Cite um *texto* e use ${ctx.prefixo}addstts\n` +
        `│\n` +
        `├› 💛 Pra postar só p/ Amigos Próximos, adicione /vip\n` +
        `├›   no final: ${ctx.prefixo}addstts oi delicia/vip\n` +
        `╰┣━━━━━━━━━━━━━━╯`
      ));
    } catch (e) {
      await ctx.react("❌");
      return ctx.reply(__rmd_wrap(`🩷 Erro ao enviar status: _${e.message}_`));
    }
  },
};

// Registra no cache de status para que !delstts/antistatus consigam
// achar/apagar depois — mesmo comportamento de antes, só que agora
// reaproveitado nos 4 tipos de conteúdo.
function registrarRastro(ctx, sid) {
  if (!sid) return;
  try {
    rastrearStatus({
      id: sid,
      autor: ctx.conn.user?.id || ctx.conn.user?.lid,
      grupo: ctx.jid,
      fromMe: true,
    });
  } catch {}
}
