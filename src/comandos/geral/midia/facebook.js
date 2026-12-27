import { bold } from '../../../nucleo/ui_visual.js';
import { sendZoneMedia, requireZoneKey } from '../../../lib/zone.js';

export default {
  nome: 'facebook', aliases: ['fb', 'fbdl'],
  desc: 'Baixa vídeo público do Facebook pela Zone API 📘', categoria: 'geral',
  async executar(ctx) {
    const url = ctx.args.join(' ').trim();
    if (!url) return ctx.reply(`╭━━━ 📘 ${bold('FACEBOOK')}\n│\n├› Uso: ${ctx.prefixo}facebook <link>\n╰› 🩷 Rayssa MD`);
    if (!/facebook\.com\//i.test(url) && !/fb\.watch\//i.test(url)) return ctx.reply('❌ Envie um link válido do Facebook.');
    await ctx.react('⏳');
    try {
      requireZoneKey();
      await sendZoneMedia(ctx, 'facebook', url);
      await ctx.react('✅');
    } catch (e) {
      await ctx.react('❌');
      return ctx.reply(`❌ Não consegui baixar esse vídeo pela Zone API.\n_${e.message}_`);
    }
  },
};
