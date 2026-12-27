import {
  extrairIdOuUrl,
  zoneResolveVideo,
  prepararMp4,
  enviarMp4,
  montarUso,
  montarErro,
} from "./playCore.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — playvid v2
//   • Zone API resolve o vídeo
//   • MP4 progressivo é enviado SEM ffmpeg
//   • ffmpeg vira somente fallback de compatibilidade
// ════════════════════════════════════════════════════════

async function _baixarMp4Video(ctx, resultado) {
  try {
    await ctx.react("⏳");

    const pronto = await prepararMp4(resultado);
    await enviarMp4(ctx, pronto);

    // Debug técnico fica no log do servidor, não polui o grupo.
    console.log(
      `[PLAYVID] ok • ${pronto.metodo || "desconhecido"} • ` +
      `${((pronto.tamanho || pronto.buffer?.length || 0) / 1024 / 1024).toFixed(2)}MB • ` +
      `${pronto.r?.videoId || "sem-id"}`
    );

    await ctx.react("✅");
    return true;
  } catch (e) {
    await ctx.react("❌");

    console.error("[PLAYVID]", {
      message: e?.message,
      code: e?.code,
      urlTentada: e?.urlTentada,
      stack: e?.stack,
    });

    await ctx.reply(
      montarErro({
        acao: "baixar vídeo",
        e,
        emoji: "❌",
      })
    ).catch(() => {});

    return false;
  }
}

export default {
  nome: "playvid",
  aliases: ["playvideo", "mp4"],
  desc: "Busca no YouTube e baixa em MP4 🎬",
  categoria: "geral",

  async executar(ctx) {
    const q = (ctx.args || []).join(" ").trim();
    if (!q) {
      return ctx.reply(
        montarUso({
          ctx,
          nome: "playvid",
          emoji: "🎬",
        })
      );
    }

    try {
      const idOuUrl = extrairIdOuUrl(q);
      const r = idOuUrl
        ? await zoneResolveVideo({ idOuUrl })
        : await zoneResolveVideo({ termo: q });

      return _baixarMp4Video(ctx, r);
    } catch (e) {
      await ctx.react("❌").catch?.(() => {});
      console.error("[PLAYVID:RESOLVE]", e);

      return ctx.reply(
        montarErro({
          acao: "localizar vídeo",
          e,
          emoji: "❌",
        })
      );
    }
  },
};

export { _baixarMp4Video };
