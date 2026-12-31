import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { downloadContentFromMessage } from "../../lib/baileys.js";
import { findCallAttachment, readCallAttachment } from "../../sistemas/call_attachment.js";
import { audioToPcm, getCallMusic, setCallMusic, clearCallMusic, armCallMusicWatchdog } from "../../sistemas/call_music.js";

import { zoneFailure, zoneConfigSummary } from "../../lib/zone_diagnostics.js";

const preparing = new Set();

export default {
  nome: "playcall",
  aliases: ["callplay"],
  soGrupo: true,
  soDono: true,
  desc: "Toca áudio na call do grupo. Responda a um arquivo de áudio com #playcall.",

  async executar(ctx) {
    if (!ctx.eDono) return ctx.reply(__rmd_wrap("👑 Este comando é exclusivo do meu dono."));
    const termo = (ctx.args || []).join(" ").trim();
    const attachment = findCallAttachment(ctx);
    if (!termo && !attachment) return ctx.reply(__rmd_wrap(`🎵 Responda a um áudio ou MP3 que você tenha autorização para tocar com *${ctx.prefixo}playcall*.`));
    if (preparing.has(ctx.jid)) return ctx.reply(__rmd_wrap("🎧 Já estou preparando áudio para este grupo. Aguarde."));
    if (getCallMusic(ctx.jid)) return ctx.reply(__rmd_wrap(`🎧 Já existe uma música em call neste grupo. Use *${ctx.prefixo}stopcall* primeiro.`));

    preparing.add(ctx.jid);
    let callId = null;
    let stage = "preparação";
    try {
      await ctx.react?.("🎵");
      let info, audio;
      if (attachment) {
        stage = "arquivo";
        audio = await readCallAttachment(attachment, downloadContentFromMessage);
        info = { titulo: attachment.title || "Áudio enviado" };
      } else {
        // Preserve the existing provider flow; do not bypass a refusal from Zone.
        stage = "configuração Zone";
        const { requireZoneKey, zoneConfig } = await import("../../lib/zone.js");
        requireZoneKey();
        const summary = zoneConfigSummary(zoneConfig());
        console.info(`[PLAYCALL] Zone host=${summary.host} origem=${summary.keySource}`);
        stage = "carregar integração";
        const { zoneResolveAudio, baixarBufferComFallback, extrairIdOuUrl } = await import("../geral/midia/playCore.js");
        const idOuUrl = extrairIdOuUrl(termo);
        stage = "requisição Zone";
        info = await zoneResolveAudio({ termo, idOuUrl });
        stage = "obter arquivo";
        audio = await baixarBufferComFallback([info.stream, info.download]);
      }
      stage = "conversão";
      const pcmBuffer = await audioToPcm(audio, attachment ? { maxSeconds: 900 } : {});
      stage = "chamada";

      const aberta = await ctx.conn.startGroupCall(ctx.jid, ctx.jid);
      callId = aberta?.callId;
      if (!callId) throw new Error("o WhatsApp não retornou o ID da chamada");

      // A call atual fica guardada AQUI, por grupo e por callId.
      // O listener global sock.ev.on('call') usa esse mesmo estado.
      setCallMusic(ctx.jid, {
        callId,
        pcmBuffer,
        titulo: info.titulo || termo,
        groupName: String(ctx.nomeGrupo || ctx.groupName || "Grupo em chamada").slice(0,120),
        status: "waiting_peer",
        audioStarted: false,
        starting: false,
        stopped: false,
        createdAt: Date.now(),
        onStarted: async () => {
          await ctx.reply(__rmd_wrap(`🎧 *Tocando na call*\n\n🎵 ${info.titulo || termo}\n🎛️ Player: *${ctx.prefixo}playercall*\n⏹️ Para encerrar: *${ctx.prefixo}stopcall*`));
        },
        onTimeout: async () => {
          await ctx.reply(__rmd_wrap("⚠️ Ninguém conectou ao áudio da call em 90s. Encerrei a chamada."));
        },
        onError: async (e) => {
          await ctx.reply(__rmd_wrap(`⚠️ A call abriu, mas o áudio falhou.\n${String(e?.message || e).slice(0, 300)}`));
        },
      });

      armCallMusicWatchdog(ctx.conn, ctx.jid);
      // Enrich the player without delaying the call or exposing the group JID to the site.
      if (typeof ctx.conn.groupMetadata === "function") Promise.resolve().then(()=>ctx.conn.groupMetadata(ctx.jid)).then(meta=>{const live=getCallMusic(ctx.jid);if(live?.callId===callId&&meta?.subject)live.groupName=String(meta.subject).slice(0,120)}).catch(()=>{});

      return ctx.reply(__rmd_wrap(
        `📞 *Call aberta*\n\n` +
        `🎵 ${info.titulo || termo}\n` +
        `Entre na chamada. A Rayssa vai começar quando detectar um peer de áudio conectado.\n\n🎛️ Controle: ${ctx.prefixo}playercall`
      ));
    } catch (e) {
      if (callId) {
        try { if (typeof ctx.conn.stopCallMedia === "function") await ctx.conn.stopCallMedia(callId); else ctx.conn.stopCallAudio?.(callId); } catch {}
        try { await ctx.conn.endCall(callId); } catch {}
      }
      clearCallMusic(ctx.jid);
      if (["configuração Zone", "carregar integração", "requisição Zone", "obter arquivo"].includes(stage)) {
        const detalhe = zoneFailure(stage, e);
        console.warn(`[PLAYCALL] ${stage}: ${detalhe}`);
        return ctx.reply(__rmd_wrap(`⚠️ Falha antes de abrir a call (${stage}).\n${detalhe}\n\nUse *${ctx.prefixo}zonecheck* para conferir a configuração sem mostrar sua chave.`));
      }
      const msg = String(e?.message || e || "erro desconhecido");
      const dica = /opus|opusscript/i.test(msg) ? "\n\n⚙️ A host precisa ter `opusscript` instalado." : "";
      return ctx.reply(__rmd_wrap(`⚠️ Não consegui tocar na call (${stage}).\n${msg.slice(0, 350)}${dica}`));
    } finally {
      preparing.delete(ctx.jid);
    }
  },
};
