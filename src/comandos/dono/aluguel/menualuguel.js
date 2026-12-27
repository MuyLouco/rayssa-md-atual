import { wrapReply as __rmd_wrap } from "../../../nucleo/ui_visual.js";

const I = (cmd) => `┃֪࣪𝆺᮫𝅥✧ ${String(cmd).trim().split(/\s+/)[0]}`;

export default {
  nome: "menualuguel",
  aliases: ["aluguelcmds", "rentmenu", "menurent"],
  apenasDono: true,
  executar: async (ctx) => {
    if (!ctx.eDono) return ctx.reply(__rmd_wrap("👑 Este menu é exclusivo do meu dono."));
    const p = ctx.prefixo;
    const H = (emoji, titulo) => `╭┈ׅׄ┉ׅ━━ׁ۫━፝֟━̷━𑁁━${emoji}━𑁁━፝֟━̷━ׁ۫━━┉ֹׅ┈ׅ╮\n┃֪࣪𝆺᮫𝅥   𓆩${emoji} *${titulo}* ${emoji}𓆪`;
    const C = (emoji) => `╰ׅ┈ׅׄ┉ׅ━━ׁ۫━፝֟━̷━𑁁━${emoji}━𑁁━፝֟━̷━ׁ۫━━┉ֹׅ┈ׅ╯`;
    const texto = [
      `𑁍༺ 💰 *𝐌𝐄𝐍𝐔 𝐀𝐋𝐔𝐆𝐔𝐄𝐋* ༻𑁍`, ``,
      H(`👤`,`CLIENTE`), I(`${p}planos`), I(`${p}alugar`), I(`${p}teste`), I(`${p}meubot`), C(`👤`), ``,
      H(`👑`,`DONO`), I(`${p}addrent`), I(`${p}listrent`), I(`${p}verlink`), I(`${p}delrent`), I(`${p}tirarrent`), I(`${p}lastrent`), I(`${p}cortesia`), C(`👑`), ``,
      H(`🧩`,`CONFIGURAÇÃO`), I(`${p}configaluguel`), C(`🧩`),
    ].join("\n");
    return ctx.reply(__rmd_wrap(texto));
  },
};
