// RAY CITY — menu principal.

export default {
  nome: "menurpg",
  aliases: ["rpgmenu", "raycity", "cidade"],
  executar: async (ctx) => {
    const p = ctx.prefixo;
    const H = (emoji, titulo) => `╭┈ׅׄ┉ׅ━━ׁ۫━፝֟━̷━𑁁━${emoji}━𑁁━፝֟━̷━ׁ۫━━┉ֹׅ┈ׅ╮\n┃֪࣪𝆺᮫𝅥   𓆩${emoji} *${titulo}* ${emoji}𓆪`;
    const C = (emoji) => `╰ׅ┈ׅׄ┉ׅ━━ׁ۫━፝֟━̷━𑁁━${emoji}━𑁁━፝֟━̷━ׁ۫━━┉ֹׅ┈ׅ╯`;
    const I = (cmd) => `┃֪࣪𝆺᮫𝅥✧ ${cmd}`;
    const menu = [
      `𑁍༺ 🏙️ *𝐌𝐄𝐍𝐔 𝐑𝐏𝐆* ༻𑁍`,
      ``,
      H(`💼`,`CIDADE`), I(`${p}trabalhar`), I(`${p}emprego`), I(`${p}perfil`), I(`${p}status`), I(`${p}descansar`), I(`${p}hotel`), I(`${p}diario`), C(`💼`), ``,
      H(`🌎`,`AÇÕES`), I(`${p}explorar`), I(`${p}pescar`), I(`${p}minerar`), I(`${p}lenhar`), C(`🌎`), ``,
      H(`💰`,`ECONOMIA`), I(`${p}saldorpg`), I(`${p}banco`), I(`${p}investir`), I(`${p}investimentos`), I(`${p}pix`), I(`${p}loja`), I(`${p}mercado`), C(`💰`), ``,
      H(`🌱`,`PATRIMÔNIO & GESTÃO`), I(`${p}fazenda`), I(`${p}empresa`), I(`${p}rayssa`), I(`${p}gerente`), C(`🌱`), ``,
      H(`🎒`,`ITENS`), I(`${p}inventario`), I(`${p}usar`), I(`${p}oficina`), I(`${p}colecao`), C(`🎒`), ``,
      H(`🎯`,`PROGRESSO`), I(`${p}missoes`), I(`${p}resgatar`), I(`${p}rankrpg`), I(`${p}ranknivel`), I(`${p}conquistas`), I(`${p}titulos`), I(`${p}imoveis`), I(`${p}casa`), I(`${p}deposito`), C(`🎯`), ``,
      H(`🥷`,`CRIME`), I(`${p}roubar`), I(`${p}protecao`), C(`🥷`),
    ].join("\n");
    await ctx.reply(menu);
  },
};
