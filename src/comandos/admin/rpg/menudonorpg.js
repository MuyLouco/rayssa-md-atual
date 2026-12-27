export default {
  nome: "menudonorpg",
  aliases: ["rpgadm", "menurpgdono", "menucitydono"],
  executar: async (ctx) => {
    const p = ctx.prefixo;
    const H = (emoji, titulo) => `╭┈ׅׄ┉ׅ━━ׁ۫━፝֟━̷━𑁁━${emoji}━𑁁━፝֟━̷━ׁ۫━━┉ֹׅ┈ׅ╮\n┃֪࣪𝆺᮫𝅥   𓆩${emoji} *${titulo}* ${emoji}𓆪`;
    const C = (emoji) => `╰ׅ┈ׅׄ┉ׅ━━ׁ۫━፝֟━̷━𑁁━${emoji}━𑁁━፝֟━̷━ׁ۫━━┉ֹׅ┈ׅ╯`;
    const I = (cmd) => `┃֪࣪𝆺᮫𝅥✧ ${cmd}`;
    const menu = [
      `𑁍༺ 🏙️ *𝐏𝐀𝐈𝐍𝐄𝐋 𝐑𝐀𝐘 𝐂𝐈𝐓𝐘* ༻𑁍`, ``,
      H(`🛡️`,`SISTEMA`), I(`${p}rpg`), I(`${p}ativarcity`), I(`${p}desativarcity`), C(`🛡️`), ``,
      H(`🧩`,`CONFIGURAÇÃO`), I(`${p}precos`), I(`${p}setpreco`), I(`${p}resetpreco`), I(`${p}tempos`), I(`${p}settempo`), I(`${p}resettempo`), C(`🧩`), ``,
      H(`💰`,`CARTEIRA`), I(`${p}addgold`), I(`${p}rmgold`), I(`${p}setgold`), I(`${p}resetcarteira`), C(`💰`), ``,
      H(`🏦`,`BANCO`), I(`${p}addbanco`), I(`${p}rmbanco`), I(`${p}setbanco`), I(`${p}resetbanco`), C(`🏦`), ``,
      H(`💼`,`EMPREGO`), I(`${p}setemprego`), I(`${p}removeremprego`), C(`💼`), ``,
      H(`🎒`,`ITENS E MOCHILA`), I(`${p}daritem`), I(`${p}tiraritem`), I(`${p}setmochila`), I(`${p}limparinventario`), I(`${p}resetinventario`), C(`🎒`), ``,
      H(`🛠️`,`EQUIPAMENTOS`), I(`${p}darequip`), I(`${p}tirarequip`), C(`🛠️`), ``,
      H(`😮‍💨`,`CANSAÇO E AÇÕES`), I(`${p}descansar`), I(`${p}resetcansaco`), I(`${p}resetatividades`), C(`😮‍💨`), ``,
      H(`🎯`,`MISSÕES`), I(`${p}resetmissoes`), I(`${p}novasmissoes`), C(`🎯`), ``,
      H(`🚫`,`CONTA`), I(`${p}resetconta`), I(`${p}banrpg`), I(`${p}unbanrpg`), I(`${p}congelarconta`), I(`${p}descongelarconta`), C(`🚫`), ``,
      H(`📋`,`LOGS`), I(`${p}moneylogs`), I(`${p}banklogs`), I(`${p}shoplogs`), I(`${p}adminlogs`), C(`📋`),
    ].join("\n");
    await ctx.reply(menu);
  },
};
