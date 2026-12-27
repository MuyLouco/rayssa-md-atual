import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { zoneResolveAudio, baixarBufferComFallback, extrairIdOuUrl } from "../geral/midia/playCore.js";
import { audioToPcm, getCallMusic, setCallMusic, clearCallMusic, armCallMusicWatchdog } from "../../sistemas/call_music.js";

export default {
  nome: "playcall",
  aliases: ["callplay"],
  soGrupo: true,
  soDono: true,
  desc: "Abre uma call no grupo e toca uma música. Uso: #playcall <link/nome>",

  async executar(ctx) {
    if (!ctx.eDono) return ctx.reply(__rmd_wrap("👑 Este comando é exclusivo do meu dono."));
    const termo = (ctx.args || []).join(" ").trim();
    if (!termo) return ctx.reply(__rmd_wrap(`🎵 Use: *${ctx.prefixo}playcall <link/nome>*`));
    if (getCallMusic(ctx.jid)) return ctx.reply(__rmd_wrap(`🎧 Já existe uma música em call neste grupo. Use *${ctx.prefixo}stopcall* primeiro.`));

    let callId = null;
    try {
      await ctx.react?.("🎵");
      const idOuUrl = extrairIdOuUrl(termo);
      const info = await zoneResolveAudio({ termo, idOuUrl });
      const audio = await baixarBufferComFallback([info.stream, info.download]);
      const pcmBuffer = await audioToPcm(audio);

      const aberta = await ctx.conn.startGroupCall(ctx.jid, ctx.jid);
      callId = aberta?.callId;
      if (!callId) throw new Error("o WhatsApp não retornou o ID da chamada");

      // A call atual fica guardada AQUI, por grupo e por callId.
      // O listener global sock.ev.on('call') usa esse mesmo estado.
      setCallMusic(ctx.jid, {
        callId,
        pcmBuffer,
        titulo: info.titulo || termo,
        status: "waiting_peer",
        audioStarted: false,
        starting: false,
        stopped: false,
        createdAt: Date.now(),
        onStarted: async () => {
          await ctx.reply(__rmd_wrap(`🎧 *Tocando na call*\n\n🎵 ${info.titulo || termo}\n⏹️ Para encerrar: *${ctx.prefixo}stopcall*`));
        },
        onTimeout: async () => {
          await ctx.reply(__rmd_wrap("⚠️ Ninguém conectou ao áudio da call em 90s. Encerrei a chamada."));
        },
        onError: async (e) => {
          await ctx.reply(__rmd_wrap(`⚠️ A call abriu, mas o áudio falhou.\n${String(e?.message || e).slice(0, 300)}`));
        },
      });

      armCallMusicWatchdog(ctx.conn, ctx.jid);

      return ctx.reply(__rmd_wrap(
        `📞 *Call aberta*\n\n` +
        `🎵 ${info.titulo || termo}\n` +
        `Entre na chamada. A Rayssa vai começar quando detectar um peer de áudio conectado.`
      ));
    } catch (e) {
      if (callId) {
        try { ctx.conn.stopCallAudio(callId); } catch {}
        try { await ctx.conn.endCall(callId); } catch {}
      }
      clearCallMusic(ctx.jid);
      const msg = String(e?.message || e || "erro desconhecido");
      const dica = /opus|opusscript/i.test(msg) ? "\n\n⚙️ A host precisa ter `opusscript` instalado." : "";
      return ctx.reply(__rmd_wrap(`⚠️ Não consegui tocar na call.\n${msg.slice(0, 350)}${dica}`));
    }
  },
};
