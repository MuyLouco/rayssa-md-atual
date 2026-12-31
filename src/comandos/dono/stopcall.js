import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import { getCallMusic, stopGroupCallMusic } from "../../sistemas/call_music.js";

export default {
  nome: "stopcall",
  aliases: ["pararcall"],
  soGrupo: true,
  soDono: true,
  desc: "Para a música e encerra a call iniciada pela Rayssa.",

  async executar(ctx) {
    if (!ctx.eDono) return ctx.reply(__rmd_wrap("👑 Este comando é exclusivo do meu dono."));
    if (!getCallMusic(ctx.jid)) return ctx.reply(__rmd_wrap("🎧 Não existe call de música ativa neste grupo."));
    try {
      const state=getCallMusic(ctx.jid);
      if (!state || !await stopGroupCallMusic(ctx.conn, ctx.jid, state.callId)) return ctx.reply(__rmd_wrap("A call mudou. Consulte o player."));
      await ctx.react?.("⏹️");
      return ctx.reply(__rmd_wrap("⏹️ Música parada e call encerrada."));
    } catch (e) { return ctx.reply(__rmd_wrap(String(e?.message || e).slice(0,200))); }
  },
};
