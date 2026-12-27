import { bold as __rmd_bold } from "../../nucleo/ui_visual.js";
import { enviarMenu } from "../../ajudantes/menu_foto.js";

const H = (emoji, titulo) => `╭┈ׅׄ┉ׅ━━ׁ۫━፝֟━̷━𑁁━${emoji}━𑁁━፝֟━̷━ׁ۫━━┉ֹׅ┈ׅ╮
┃֪࣪𝆺᮫𝅥   𓆩${emoji} *${String(titulo).toUpperCase()}* ${emoji}𓆪`;
const C = (emoji) => `╰ׅ┈ׅׄ┉ׅ━━ׁ۫━፝֟━̷━𑁁━${emoji}━𑁁━፝֟━̷━ׁ۫━━┉ֹׅ┈ׅ╯`;
const I = (cmd) => `┃֪࣪𝆺᮫𝅥✧ ${String(cmd).trim().split(/\s+/)[0]}`;

export default {
  nome:    'menudownloads',
  aliases: ['menudl', 'menumidia', 'downloads'],

  executar: async (ctx) => {
    const p   = ctx.prefixo
const texto = [
      `𑁍༺ 📥 𝐌𝐄𝐍𝐔 𝐃𝐎𝐖𝐍𝐋𝐎𝐀𝐃𝐒 ༻𑁍`,
      ``,
      H(`🎵`, `MÚSICA / VÍDEO`),
      I(`${p}play`),
      I(`${p}tiktok`),
      I(`${p}ttk2`),
      I(`${p}instagram`),
      I(`${p}facebook`),
      I(`${p}tomp3`),
      C(`🎵`),
      ``,
      H(`🖼️`, `MÍDIA & FIGURINHAS`),
      I(`${p}s`),
      I(`${p}toimg`),
      I(`${p}togif`),
      I(`${p}take`),
      I(`${p}rgtake`),
      I(`${p}rename`),
      I(`${p}pack <nome> <autor>`),
      I(`${p}pack2 <tema>`),
      I(`${p}pack3`),
      C(`🖼️`),
      ``,
      H(`🤖`, `IA / GERAÇÃO`),      I(`${p}totext`),
      C(`🤖`),
      ``,
    ].join('\n')

    await enviarMenu(ctx, 'menudownloads', texto)
  },
}
