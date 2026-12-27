import { extrairIdOuUrl, prepararMp4, enviarPreview, enviarDocVideo, montarUso, montarErro } from "./playCore.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/midia/p4.js
//   Manda thumb + informações e depois o vídeo como DOCUMENTO.
// ════════════════════════════════════════════════════════

export default {
  nome:      'p4',
  aliases:   [],
  desc:      'Busca no YouTube: thumb com infos + vídeo em documento 📹 (Zone API)',
  categoria: 'geral',

  async executar(ctx) {
    const q = ctx.args.join(' ').trim();
    if (!q) return ctx.reply(montarUso({ ctx, nome: 'p4', emoji: '📹' }));

    const idOuUrl = extrairIdOuUrl(q);
    const alvo = idOuUrl ? { videoId: idOuUrl } : { termo: q };

    try {
      await ctx.react('⏳');
      const pronto = await prepararMp4(alvo);
      await enviarPreview(ctx, pronto);
      await enviarDocVideo(ctx, pronto);
      await ctx.react('✅');
    } catch (e) {
      await ctx.react('❌');
      await ctx.reply(montarErro({ acao: 'baixar vídeo', e })).catch(() => {});
    }
  },
};
