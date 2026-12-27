import { extrairIdOuUrl, prepararMp4, enviarPreview, enviarMp4, montarUso, montarErro } from "./playCore.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/midia/p2.js
//   Manda thumb + informações e depois o vídeo (MP4) direto.
// ════════════════════════════════════════════════════════

export default {
  nome:      'p2',
  aliases:   [],
  desc:      'Busca no YouTube: manda thumb com infos + vídeo 🎬 (Zone API)',
  categoria: 'geral',

  async executar(ctx) {
    const q = ctx.args.join(' ').trim();
    if (!q) return ctx.reply(montarUso({ ctx, nome: 'p2', emoji: '🎬' }));

    const idOuUrl = extrairIdOuUrl(q);
    const alvo = idOuUrl ? { videoId: idOuUrl } : { termo: q };

    try {
      await ctx.react('⏳');
      const pronto = await prepararMp4(alvo);
      await enviarPreview(ctx, pronto);
      await enviarMp4(ctx, pronto);
      await ctx.react('✅');
    } catch (e) {
      await ctx.react('❌');
      await ctx.reply(montarErro({ acao: 'baixar vídeo', e })).catch(() => {});
    }
  },
};
