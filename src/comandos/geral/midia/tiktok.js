import { bold } from '../../../nucleo/ui_visual.js';
import { sendZoneMedia, requireZoneKey } from '../../../lib/zone.js';

export default {
  nome: 'tiktok', aliases: ['ttk', 'tt'],
  desc: 'Baixa vídeos e mídias do TikTok pela Zone API 🎵', categoria: 'geral',
  async executar(ctx) {
    const url = ctx.args.join(' ').trim();
    if (!url) return ctx.reply(`╭━━━ 🎵 ${bold('TIKTOK')}\n│\n├› Uso: ${ctx.prefixo}tiktok <link>\n╰› 🩷 Rayssa MD`);
    if (!/tiktok\.com\//i.test(url)) return ctx.reply('❌ Envie um link válido do TikTok.');
    await ctx.react('⏳');
    try {
      requireZoneKey();
      await sendZoneMedia(ctx, 'tiktok', url);
      await ctx.react('✅');
    } catch (e) {
      await ctx.react('❌');
      return ctx.reply(`❌ Não consegui baixar essa mídia pela Zone API.\n_${e.message}_`);
    }
  },
};
