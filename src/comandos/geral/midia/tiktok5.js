import { sendZoneMedia, requireZoneKey } from '../../../lib/zone.js';
import { bold } from '../../../nucleo/ui_visual.js';

export default {
  nome: "tiktok5", aliases: ["tthd", "tiktokhd"],
  desc: "Baixa mídia do TikTok pela Zone API 🎥", categoria: 'geral',
  async executar(ctx) {
    const url = ctx.args.join(' ').trim();
    if (!url) return ctx.reply(`╭━━━ 🌐 ${bold('TIKTOK5')}\n│\n├› Uso: ${ctx.prefixo}tiktok5 <link>\n╰› 🩷 Rayssa MD`);
    await ctx.react('⏳');
    try {
      requireZoneKey();
      const network = /instagram\.com/i.test(url) ? 'instagram' : /facebook\.com|fb\.watch/i.test(url) ? 'facebook' : 'tiktok';
      await sendZoneMedia(ctx, network, url);
      await ctx.react('✅');
    } catch (e) {
      await ctx.react('❌');
      return ctx.reply(`❌ Falha no download pela Zone API: ${e.message}`);
    }
  },
};
