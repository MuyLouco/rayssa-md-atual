import { extrairIdOuUrl, prepararMp3, enviarPreview, enviarDoc, montarUso, montarErro } from "./playCore.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/midia/p3.js
//   Manda thumb + informações e depois o áudio como DOCUMENTO.
// ════════════════════════════════════════════════════════

export default {
  nome:      'p3',
  aliases:   [],
  desc:      'Busca no YouTube: thumb com infos + áudio em documento 📄 (Zone API)',
  categoria: 'geral',

  async executar(ctx) {
    const q = ctx.args.join(' ').trim();
    if (!q) return ctx.reply(montarUso({ ctx, nome: 'p3', emoji: '📄' }));

    const idOuUrl = extrairIdOuUrl(q);
    const alvo = idOuUrl ? { videoId: idOuUrl } : { termo: q };

    try {
      await ctx.react('⏳');
      const pronto = await prepararMp3(alvo);
      await enviarPreview(ctx, pronto);
      await enviarDoc(ctx, pronto);
      await ctx.react('✅');
    } catch (e) {
      await ctx.react('❌');
      await ctx.reply(montarErro({ acao: 'baixar áudio', e })).catch(() => {});
    }
  },
};
