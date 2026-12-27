import { extrairIdOuUrl, prepararMp3, enviarPreview, enviarMp3, montarUso, montarErro } from "./playCore.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/midia/p.js
//   Manda thumb + informações e depois o áudio (MP3) direto.
// ════════════════════════════════════════════════════════

export default {
  nome:      'p',
  aliases:   [],
  desc:      'Busca no YouTube: manda thumb com infos + áudio 🎵 (Zone API)',
  categoria: 'geral',

  async executar(ctx) {
    const q = ctx.args.join(' ').trim();
    if (!q) return ctx.reply(montarUso({ ctx, nome: 'p', emoji: '🎵' }));

    const idOuUrl = extrairIdOuUrl(q);
    const alvo = idOuUrl ? { videoId: idOuUrl } : { termo: q };

    try {
      await ctx.react('⏳');
      const pronto = await prepararMp3(alvo);
      await enviarPreview(ctx, pronto);
      await enviarMp3(ctx, pronto);
      await ctx.react('✅');
    } catch (e) {
      await ctx.react('❌');
      await ctx.reply(montarErro({ acao: 'baixar áudio', e })).catch(() => {});
    }
  },
};
