import { bold } from '../../../nucleo/ui_visual.js';
import { sendZoneMedia, requireZoneKey } from '../../../lib/zone.js';
import { logger } from '../../../ferramentas/logger.js';

export default {
  nome: 'instagram', aliases: ['ig', 'insta', 'reels', 'igvideo', 'instavideo', 'igstory'],
  desc: 'Baixa mídia do Instagram pela Zone API 📸', categoria: 'geral',
  async executar(ctx) {
    const url = ctx.args.join(' ').trim();
    if (!url) return ctx.reply(`╭━━━ 📸 ${bold('INSTAGRAM')}\n│\n├› Uso: ${ctx.prefixo}instagram <link>\n╰› 🩷 Rayssa MD`);
    if (!/instagram\.com\//i.test(url)) return ctx.reply('❌ Envie um link válido do Instagram.');
    await ctx.react('⏳');
    try {
      requireZoneKey();
      const result = await sendZoneMedia(ctx, 'instagram', url);
      await ctx.react('✅');
      if (!result.count) throw new Error('Nenhuma mídia encontrada.');
    } catch (e) {
      logger.error(`[IG/ZONE] ${e.message}`);
      await ctx.react('❌');
      return ctx.reply(`❌ Não consegui baixar essa mídia pela Zone API.\n_${e.message}_`);
    }
  },
};
