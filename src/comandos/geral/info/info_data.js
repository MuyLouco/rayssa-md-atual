
// ============================================================
// RAYSSA MD — info_data.js
// Base de descrições (INFOS) e apelidos (APELIDOS) usados por
// src/comandos/geral/info/info.js (Visual v5.0).
// Extraído do info.js original para preservar a documentação.
// ============================================================

const INFOS = {
  // ───── perfil / info / menus ─────
  me:         { titulo: "👤 ME (perfil)", desc: "Mostra seu perfil: nome, número, nível, premium, avisos.", uso: "{p}me" },
  info:       { titulo: "ℹ️ INFO",        desc: "Explica o que faz qualquer comando ou sistema do bot.",   uso: "{p}info <comando>" },
  novidades:  { titulo: "🆕 NOVIDADES",   desc: "Mostra a última atualização do bot (changelog).",         uso: "{p}novidades" },
  menu:       { titulo: "📋 MENU",        desc: "Lista os menus disponíveis (geral, admin, dono).",        uso: "{p}menu" },
  menugeral:  { titulo: "📋 MENUGERAL",   desc: "Mostra o menu geral (comandos para todos).",              uso: "{p}menugeral" },
  menuadm:    { titulo: "📋 MENUADM",     desc: "Mostra o menu de comandos de admin.",                     uso: "{p}menuadm" },
  menudono:   { titulo: "📋 MENUDONO",    desc: "Mostra o menu de comandos do dono.",                      uso: "{p}menudono" },

  // ───── prefixo ─────
  prefixo:     { titulo: "🔣 PREFIXO",     desc: "Mostra o prefixo atual do bot. Pode ser usado SEM prefixo.", uso: "prefixo" },
  multiprefixo:{ titulo: "⚙️ MULTIPREFIXO",desc: "Permite usar mais de um prefixo no grupo. Quando ON, só os prefixos cadastrados funcionam.", uso: "{p}multiprefixo  •  {p}multiprefixo off" },
  addprefixo:  { titulo: "➕ ADDPREFIXO",  desc: "Adiciona um prefixo ao grupo (1–3 caracteres).",         uso: "{p}addprefixo <símbolo>" },
  rmprefixo:   { titulo: "➖ RMPREFIXO",   desc: "Remove um prefixo do grupo. Mínimo de 1 sempre ativo.",  uso: "{p}rmprefixo <símbolo>" },
  listprefixo: { titulo: "📜 LISTPREFIXO", desc: "Lista os prefixos ativos no grupo.",                     uso: "{p}listprefixo" },
  novoprefixo: { titulo: "🔑 NOVOPREFIXO", desc: "Altera o prefixo global do bot (apenas dono).",          uso: "{p}novoprefixo <símbolo>" },

  // ───── mídia ─────
  sticker: { titulo: "🖼️ STICKER", desc: "Converte imagem, vídeo ou GIF em figurinha até 2MB, preservando animação e sem bordas pretas.", uso: "{p}s (cite mídia)  •  {p}sticker" },
  toimg:   { titulo: "🖼️ TOIMG",   desc: "Converte figurinha em imagem.",       uso: "{p}toimg (cite figurinha)" },
  togif:   { titulo: "🎞️ TOGIF",   desc: "Converte figurinha animada em GIF/vídeo. Cite uma figurinha animada.", uso: "{p}togif (cite figurinha animada)" },
  totext:  { titulo: "🗣️ TOTEXT",  desc: "Transcreve áudio em texto.",          uso: "{p}totext (cite áudio)" },
  playvid: { titulo: "🎬 PLAYVID", desc: "Busca no YouTube e envia vídeo em MP4.", uso: "{p}playvid <nome ou link>" },
  p:       { titulo: "🎵 P",        desc: "Manda o áudio do YouTube direto, sem menu.",                         uso: "{p}p <nome ou link>" },
  p2:      { titulo: "🎬 P2",       desc: "Manda o vídeo do YouTube direto, sem menu.",                         uso: "{p}p2 <nome ou link>" },
  p3:      { titulo: "📄 P3",       desc: "Manda o áudio do YouTube direto, em formato de documento.",          uso: "{p}p3 <nome ou link>" },
  play2:   { titulo: "🎬 PLAY2",    desc: "Igual o !play, mas com thumb + botão + lista tudo em vídeo (MP4).",  uso: "{p}play2 <busca/link>" },
  play3:   { titulo: "📄 PLAY3",    desc: "Igual o !play, mas com thumb + botão + lista tudo em áudio-doc.",    uso: "{p}play3 <busca/link>" },
  tiktok:  { titulo: "🎬 TIKTOK",  desc: "Baixa vídeo do TikTok sem marca d'água.",      uso: "{p}tiktok <link>" },
  ttk2:    { titulo: "🎵 TTK2",    desc: "Baixa apenas o áudio de um TikTok.",           uso: "{p}ttk2 <link>" },
  play:    { titulo: "🎵 PLAY",    desc: "Baixa áudio/música do YouTube.", uso: "{p}play <busca/link>" },
  cotacao: { titulo: "💵 COTACAO", desc: "Mostra cotações em tempo real: dólar (USD), euro (EUR) e bitcoin (BTC) em reais.", uso: "{p}cotacao  •  {p}dolar  •  {p}euro  •  {p}btc" },
  clima:   { titulo: "🌤️ CLIMA",   desc: "Previsão do tempo de qualquer cidade, com temperatura, sensação térmica, umidade, vento e próximos 3 dias.", uso: "{p}clima <cidade>  •  ex: {p}clima São Paulo" },
  traduzir:{ titulo: "🌐 TRADUZIR",desc: "Traduz texto para outro idioma. Idiomas: en, es, fr, de, it, ja, ko, zh, ru, ar. O texto de origem deve estar em português.", uso: "{p}traduzir <idioma> <texto>  •  ex: {p}traduzir en Olá mundo" },
  letra:   { titulo: "🎵 LETRA",   desc: "Busca a letra de uma música. Separe artista e título com ' - '.", uso: "{p}letra <artista> - <música>  •  ex: {p}letra Legião Urbana - Tempo Perdido" },

  // ───── sistema ─────
  ping:   { titulo: "⚡ PING",   desc: "Mostra a velocidade de resposta do bot.", uso: "{p}ping" },
  status: { titulo: "📊 STATUS", desc: "Status do sistema do bot.",               uso: "{p}status" },
  hora:   { titulo: "🕒 HORA",   desc: "Hora e data atual.",                      uso: "{p}hora" },
  dono:   { titulo: "👑 DONO",   desc: "Mostra o dono principal.",                uso: "{p}dono" },
  donos:  { titulo: "👑 DONOS",  desc: "Lista todos os donos cadastrados.",       uso: "{p}donos" },
  infobv: { titulo: "👋 INFOBV", desc: "Guia completo de boas-vindas/despedida.", uso: "{p}infobv" },

  // ───── admin ─────
  ban:       { titulo: "🚫 BAN",       desc: "Remove membro do grupo.",     uso: "{p}ban (cite ou @)" },
  promover:  { titulo: "⬆️ PROMOVER",  desc: "Promove membro a admin.",     uso: "{p}promover (cite ou @)" },
  rebaixar:  { titulo: "⬇️ REBAIXAR",  desc: "Remove admin do membro.",     uso: "{p}rebaixar (cite ou @)" },
  todos:     { titulo: "📢 TODOS",     desc: "Marca todos com @ invisível.",uso: "{p}todos [mensagem]" },
  membros:   { titulo: "👥 MEMBROS",   desc: "Lista os membros do grupo.",  uso: "{p}membros" },
  admins:    { titulo: "👮 ADMINS",    desc: "Lista os admins do grupo.",   uso: "{p}admins" },
  mutar:     { titulo: "🔇 MUTAR",     desc: "Muta um membro (apaga msgs).",uso: "{p}mutar (cite ou @)" },
  desmutar:  { titulo: "🔊 DESMUTAR",  desc: "Desmuta o membro.",           uso: "{p}desmutar (cite ou @)" },
  listamute: { titulo: "📜 LISTAMUTE", desc: "Lista membros mutados.",      uso: "{p}listamute" },
  adv:       { titulo: "⚠️ ADV",       desc: "Adverte um membro.",          uso: "{p}adv (cite) [motivo]" },
  veradv:    { titulo: "👁️ VERADV",    desc: "Mostra advertências.",        uso: "{p}veradv (cite)" },
  zeraradv:  { titulo: "♻️ ZERARADV",  desc: "Zera as advertências.",       uso: "{p}zeraradv (cite)" },
  abrir:     { titulo: "🔓 ABRIR",     desc: "Abre o grupo.",               uso: "{p}abrir" },
  fechar:    { titulo: "🔒 FECHAR",    desc: "Fecha o grupo.",              uso: "{p}fechar" },
  setnome:   { titulo: "✏️ SETNOME",   desc: "Altera nome do grupo.",       uso: "{p}setnome <novo nome>" },
  setdesc:   { titulo: "📝 SETDESC",   desc: "Altera descrição do grupo.",  uso: "{p}setdesc <texto>" },
  infogrupo: { titulo: "🏠 INFOGRUPO", desc: "Mostra info do grupo (nome, criador, criação, participantes, admins).", uso: "{p}infogrupo" },
  infogp:    { titulo: "🏠 INFOGP",    desc: "Atalho para !infogrupo.", uso: "{p}infogp" },
  link:      { titulo: "🔗 LINK",      desc: "Link de convite do grupo.",   uso: "{p}link" },
  revogar:   { titulo: "♻️ REVOGAR",   desc: "Revoga o link de convite.",   uso: "{p}revogar" },
  apagar:    { titulo: "🗑️ APAGAR",    desc: "Apaga uma mensagem citada.",  uso: "{p}apagar (cite)" },
  sair:      { titulo: "🚪 SAIR",      desc: "Faz o bot sair do grupo (somente *dono*).", uso: "{p}sair" },
  entrar:    { titulo: "🚪 ENTRAR",    desc: "Faz o bot entrar em um grupo via link (somente *dono*).", uso: "{p}entrar <link>" },
  rvisu:     { titulo: "👁️ RVISU",     desc: "Revela mídia de visualização única (foto/vídeo/áudio). Admin/Dono.", uso: "{p}rvisu (cite a mídia)" },
  pinterest: { titulo: "📌 PINTEREST", desc: "Busca imagens e vídeos no Pinterest e envia em álbum.", uso: "{p}pinterest <termo> [|qtd|imagem/video]" },
  take:      { titulo: "🎭 TAKE",      desc: "Reescreve pack/autor de uma figurinha citada (mantém qualidade e animação).", uso: "{p}take Nome | Autor (cite figurinha)" },

  // ───── antis ─────
  antilink:        { titulo: "🛡️ ANTILINK",        desc: "Bloqueia links externos.",        uso: "{p}antilink [adv|ban]" },
  antilinkgp:      { titulo: "🛡️ ANTILINKGP",      desc: "Bloqueia links de grupo.",        uso: "{p}antilinkgp [adv|ban]" },
  antiimagem:      { titulo: "🛡️ ANTIIMAGEM",      desc: "Bloqueia imagens.",               uso: "{p}antiimagem [adv|ban]" },
  antivideo:       { titulo: "🛡️ ANTIVIDEO",       desc: "Bloqueia vídeos.",                uso: "{p}antivideo [adv|ban]" },
  antiaudio:       { titulo: "🛡️ ANTIAUDIO",       desc: "Bloqueia áudios.",                uso: "{p}antiaudio [adv|ban]" },
  antifigurinha:   { titulo: "🛡️ ANTIFIGURINHA",   desc: "Bloqueia figurinhas.",            uso: "{p}antifigurinha [adv|ban]" },
  antidocumento:   { titulo: "🛡️ ANTIDOCUMENTO",   desc: "Bloqueia documentos.",            uso: "{p}antidocumento [adv|ban]" },
  anticontato:     { titulo: "🛡️ ANTICONTATO",     desc: "Bloqueia contatos.",              uso: "{p}anticontato [adv|ban]" },
  antilocalizacao: { titulo: "🛡️ ANTILOCALIZACAO", desc: "Bloqueia localizações.",          uso: "{p}antilocalizacao [adv|ban]" },
  antifake:        { titulo: "🛡️ ANTIFAKE",        desc: "Bloqueia números estrangeiros.",  uso: "{p}antifake [1|0]" },
  antiflood:       { titulo: "🚨 ANTIFLOOD",       desc: "Bloqueia spam de mensagens.",     uso: "{p}antiflood [adv|ban]" },
  limiteflood:     { titulo: "🚨 LIMITEFLOOD",     desc: "Define limite de flood (msgs/seg).", uso: "{p}limiteflood <msgs> <segs>" },
  setfloodmax:     { titulo: "🚨 SETFLOODMAX",     desc: "Define quantas mensagens são permitidas no flood.", uso: "{p}setfloodmax <n>" },
  setfloodtempo:   { titulo: "🚨 SETFLOODTEMPO",   desc: "Define a janela de tempo (segundos) do antiflood.", uso: "{p}setfloodtempo <segs>" },
  antipalavrao:    { titulo: "🚨 ANTIPALAVRAO",    desc: "Adiciona palavrão proibido.",     uso: "{p}antipalavrao <palavra>" },
  listpalavrao:    { titulo: "🚨 LISTPALAVRAO",    desc: "Lista palavrões proibidos.",      uso: "{p}listpalavrao" },
  rmpalavrao:      { titulo: "🚨 RMPALAVRAO",      desc: "Remove palavrão da lista.",       uso: "{p}rmpalavrao <palavra>" },

  // ───── boas-vindas / despedida ─────
  bemvindo:    { titulo: "👋 BEMVINDO",    desc: "Liga/desliga boas-vindas em texto.",      uso: "{p}bemvindo 1|0" },
  bemvindo2:   { titulo: "👋 BEMVINDO2",   desc: "Liga/desliga boas-vindas com foto.",      uso: "{p}bemvindo2 1|0" },
  legendabv:   { titulo: "📝 LEGENDABV",   desc: "Define a legenda das boas-vindas.",       uso: "{p}legendabv <texto>" },
  legendabv2:  { titulo: "📝 LEGENDABV2",  desc: "Legenda das boas-vindas (modo 2).",       uso: "{p}legendabv2 <texto>" },
  legendasaiu: { titulo: "📝 LEGENDASAIU", desc: "Define a legenda da despedida.",          uso: "{p}legendasaiu <texto>" },
  legendasaiu2:{ titulo: "📝 LEGENDASAIU2",desc: "Legenda da despedida (modo 2).",          uso: "{p}legendasaiu2 <texto>" },
  bv:          { titulo: "👋 BV",          desc: "Atalho de boas-vindas (compat.).",        uso: "{p}bv" },
  despedida:   { titulo: "👋 DESPEDIDA",   desc: "Atalho de despedida (compat.).",          uso: "{p}despedida" },

  // ───── extras / automações ─────
  autofig:         { titulo: "🤖 AUTOFIG",         desc: "Imagem, vídeo e GIF viram figurinha automaticamente até 2MB, sem bordas pretas.", uso: "{p}autofig" },
  autotranscricao: { titulo: "🤖 AUTOTRANSCRICAO", desc: "Todo áudio é transcrito automaticamente.",    uso: "{p}autotranscricao" },
  autottk:         { titulo: "🎬 AUTOTTK",         desc: "Liga/desliga download automático de vídeos do TikTok quando alguém cola um link no grupo.", uso: "{p}autottk [1|0]" },
  autottk2:        { titulo: "🎵 AUTOTTK2",        desc: "Liga/desliga download automático de áudios do TikTok quando alguém cola um link no grupo.", uso: "{p}autottk2 [1|0]" },
  autoaudio:       { titulo: "🎧 AUTOAUDIO",       desc: "Liga/desliga o envio automático de áudio quando alguém digita uma palavra-chave cadastrada.", uso: "{p}autoaudio [1|0]" },
  addmp3:          { titulo: "🎧 ADDMP3",          desc: "Cadastra um áudio (dono): marque o áudio e use com a palavra que vai disparar o envio.", uso: "{p}addmp3 <palavra> (marcando um áudio)" },
  listmp3:         { titulo: "🎧 LISTMP3",         desc: "Lista as palavras-chave e áudios cadastrados no autoaudio do grupo.", uso: "{p}listmp3" },
  delmp3:          { titulo: "🎧 DELMP3",          desc: "Remove uma palavra-chave e o áudio cadastrados no autoaudio.", uso: "{p}delmp3 <palavra>" },
  afk:             { titulo: "💤 AFK",             desc: "Marca você como ausente. Ao ser citado, o bot avisa.", uso: "{p}afk [motivo]" },
  foguinho:        { titulo: "🔥 FOGUINHO",        desc: "Sistema de lembretes para manter foguinhos do TikTok acesos. Sem args mostra painel; 1/0 ativa/desativa.", uso: "{p}foguinho [1|0]" },
  foguinhohora:    { titulo: "🔥 FOGUINHOHORA",    desc: "Adiciona um horário ao sistema de foguinho (HH:MM, máx. 5 por grupo).", uso: "{p}foguinhohora HH:MM" },
  removerfoguinho: { titulo: "🔥 REMOVERFOGUINHO", desc: "Remove um horário do sistema de foguinho.", uso: "{p}removerfoguinho HH:MM" },
  foguinhos:       { titulo: "🔥 FOGUINHOS",       desc: "Lista os horários ativos de foguinho do grupo e o status.", uso: "{p}foguinhos" },
  aniversario:     { titulo: "🎂 ANIVERSARIO",     desc: "Cadastra/atualiza/remove seu aniversário (DD/MM).",        uso: "{p}aniversario <DD/MM>  •  {p}aniversario remover" },
  aniversarios:    { titulo: "🎂 ANIVERSARIOS",    desc: "Lista os aniversários cadastrados no grupo (próximos primeiro).", uso: "{p}aniversarios" },
  anivergp:        { titulo: "🎂 ANIVERGP",        desc: "Liga/desliga avisos de aniversário no grupo (auto-troca o nome no dia).", uso: "{p}anivergp [1|0]" },
  niverteste:      { titulo: "🎂 NIVERTESTE",      desc: "Agenda um evento teste de aniversário para uma pessoa.", uso: "{p}niverteste @pessoa 11:00/11:02" },

  // ───── Rayssa Arcade ─────
  velha:           { titulo: "⭕ JOGO DA VELHA",    desc: "Solo Rich ou duelo real bloqueado entre dois membros.", uso: "{p}velha  •  {p}velha @pessoa" },
  memoria:         { titulo: "🧠 MEMÓRIA",          desc: "Memory Match com 8 pares jogável dentro do WhatsApp.", uso: "{p}memoria" },
  dino:            { titulo: "🦖 DINO",             desc: "Dino Runner jogável dentro do WhatsApp.", uso: "{p}dino" },

  // ───── atividade ─────
  checkativo: { titulo: "📊 CHECKATIVO", desc: "Mostra mensagens de um membro.", uso: "{p}checkativo (cite/@)" },
  rankativo:  { titulo: "📊 RANKATIVO",  desc: "Top 5 mais ativos (ou top N).",  uso: "{p}rankativo [N]" },
  rankcmd:    { titulo: "📊 RANKCMD",    desc: "Top comandos mais usados.",      uso: "{p}rankcmd" },
  totalcmd:   { titulo: "📊 TOTALCMD",   desc: "Total de comandos executados.",  uso: "{p}totalcmd" },
  ativacoes:  { titulo: "📊 ATIVACOES",  desc: "Status de ativações do grupo.",  uso: "{p}ativacoes" },

  // ───── mensagens / casamento / enquete / notas ─────
  citar:    { titulo: "💬 CITAR",    desc: "Notifica todos sem aparecer @.", uso: "{p}citar <msg>" },
  namorar:  { titulo: "💞 NAMORAR",  desc: "Pede alguém em namoro.",          uso: "{p}namorar (cite)" },
  casar:    { titulo: "💍 CASAR",    desc: "Pede alguém em casamento.",       uso: "{p}casar (cite)" },
  aceitar:  { titulo: "✅ ACEITAR",  desc: "Aceita o pedido de namoro/casamento.", uso: "{p}aceitar" },
  rejeitar: { titulo: "❌ REJEITAR", desc: "Recusa o pedido.",                uso: "{p}rejeitar" },
  cancelar: { titulo: "🚫 CANCELAR", desc: "Cancela o pedido enviado (namoro/casamento).", uso: "{p}cancelar" },
  separar:  { titulo: "💔 SEPARAR",  desc: "Encerra a relação (namoro/casamento).", uso: "{p}separar" },
  dupla:    { titulo: "💞 DUPLA",    desc: "Status da sua dupla atual.",      uso: "{p}dupla" },
  topcasais:{ titulo: "💞 TOPCASAIS",desc: "Ranking dos casais.",             uso: "{p}topcasais" },
  enquete:           { titulo: "📊 ENQUETE",          desc: "Cria uma enquete.",       uso: "{p}enquete pergunta | op1 | op2" },
  votar:             { titulo: "📊 VOTAR",            desc: "Vota numa opção da enquete.", uso: "{p}votar <n>" },
  finalizarenquete:  { titulo: "📊 FINALIZARENQUETE", desc: "Encerra a enquete.",      uso: "{p}finalizarenquete" },
  salvarnota:  { titulo: "📝 SALVARNOTA",  desc: "Salva uma nota.",         uso: "{p}salvarnota titulo | texto" },
  nota:        { titulo: "📝 NOTA",        desc: "Mostra uma nota salva.",  uso: "{p}nota <titulo>" },
  notas:       { titulo: "📝 NOTAS",       desc: "Lista todas as notas.",   uso: "{p}notas" },
  deletarnota: { titulo: "📝 DELETARNOTA", desc: "Remove uma nota.",        uso: "{p}deletarnota <titulo>" },

  // ───── dono ─────
  setdono:      { titulo: "👑 SETDONO",      desc: "Se torna o dono principal.",        uso: "{p}setdono" },
  adddono:      { titulo: "👑 ADDDONO",      desc: "Adiciona um dono.",                  uso: "{p}adddono (cite/@)" },
  rmdono:       { titulo: "👑 RMDONO",       desc: "Remove um dono.",                    uso: "{p}rmdono (cite/@)" },
  seradm:       { titulo: "👑 SERADM",       desc: "Dono vira admin do grupo.",          uso: "{p}seradm" },
  sermembro:    { titulo: "👑 SERMEMBRO",    desc: "Dono vira membro do grupo.",         uso: "{p}sermembro" },
  banglobal:    { titulo: "🚫 BANGLOBAL",    desc: "Bane usuário do bot inteiro.",       uso: "{p}banglobal (cite)" },
  unbanglobal:  { titulo: "🚫 UNBANGLOBAL",  desc: "Desbane usuário do bot.",            uso: "{p}unbanglobal (cite)" },
  listban:      { titulo: "🚫 LISTBAN",      desc: "Lista banidos globais.",             uso: "{p}listban" },
  antipv:       { titulo: "🔒 ANTIPV",       desc: "Bloqueia comandos no PV.",           uso: "{p}antipv [block]" },
  anticall:     { titulo: "🔒 ANTICALL",     desc: "Bloqueia chamadas.",                 uso: "{p}anticall" },
  dados:        { titulo: "🔍 DADOS",        desc: "Mostra dados de um usuário.",        uso: "{p}dados (cite/@)" },

  // ───── botões (controle) ─────
  botoes: { titulo: "🔘 BOTOES",  desc: "Liga/desliga botões interativos no bot (global).", uso: "{p}botoes [1|0]" },
  boton:  { titulo: "🔘 BOTON",   desc: "Liga os botões interativos no bot.",  uso: "{p}boton" },
  botoff: { titulo: "🔘 BOTOFF",  desc: "Desliga os botões interativos no bot.", uso: "{p}botoff" },
  botons: { titulo: "🔘 BOTONS",  desc: "Mostra o status atual dos botões.",   uso: "{p}botons" },

  // ───── restrições / bloqueio de comandos ─────
  soadm:        { titulo: "🛡️ SOADM",        desc: "Modo SÓ-ADM: apenas admins podem usar comandos.", uso: "{p}soadm [1|0]" },
  blockcmd:     { titulo: "⛔ BLOCKCMD",     desc: "Bloqueia um comando globalmente (dono).", uso: "{p}blockcmd <comando>" },
  unblockcmd:   { titulo: "✅ UNBLOCKCMD",   desc: "Desbloqueia um comando globalmente.",     uso: "{p}unblockcmd <comando>" },
  blockcmdgp:   { titulo: "⛔ BLOCKCMDGP",   desc: "Bloqueia um comando neste grupo.",        uso: "{p}blockcmdgp <comando>" },
  unblockcmdgp: { titulo: "✅ UNBLOCKCMDGP", desc: "Desbloqueia um comando neste grupo.",     uso: "{p}unblockcmdgp <comando>" },
  cmdstatus:    { titulo: "📋 CMDSTATUS",    desc: "Mostra o status de restrições/bloqueios deste grupo.", uso: "{p}cmdstatus" },
  relstatus:    { titulo: "📋 RELSTATUS",    desc: "Relatório completo de restrições do bot.", uso: "{p}relstatus" },
  // ───── ALUGUEL (dono) ─────
  menualuguel:{ titulo: "💰 MENUALUGUEL",  desc: "Painel de aluguel com todos os comandos.",                                                   uso: "{p}menualuguel" },
  addrent:    { titulo: "➕ ADDRENT",      desc: "Adiciona aluguel. Cliente: !addrent numero/30d (ou com link). Dono (no gp): !addrent 1d / 0d (∞).", uso: "{p}addrent numero[/link]/tempo  •  {p}addrent 1d" },
  listrent:   { titulo: "📋 LISTRENT",     desc: "Abre menu com 'Aluguel clientes' e 'Aluguel dono'. Pode ir direto: !listrent clientes/dono.", uso: "{p}listrent [clientes|dono]" },
  delrent:    { titulo: "🗑️ DELRENT",     desc: "Remove aluguel pelo índice da última lista (delrent 1) ou escopado (c1/d1), número, JID.",  uso: "{p}delrent <índice|c1|d1|numero|jid>" },
  verlink:    { titulo: "🔗 VERLINK",      desc: "Mostra o link de convite do grupo pelo índice da última lista exibida.",                    uso: "{p}verlink <índice|c1|d1>" },
  tirarrent:  { titulo: "✂️ TIRARRENT",    desc: "Desconta tempo do aluguel do grupo atual.",                                                  uso: "{p}tirarrent <Xd|Xh>" },
  cortesia:   { titulo: "🎁 CORTESIA",     desc: "Re-autoriza um usuário a usar cortesia novamente.",                                          uso: "{p}cortesia <numero>" },
};

const APELIDOS = {
  // perfil
  perfil: "me", eu: "me", meusdados: "me",
  // prefixo
  prefix: "prefixo",
  // mídia
  fig: "sticker", figurinha: "sticker",
  musica: "play", audio: "play",
  // info / menu
  novidade: "novidades", changelog: "novidades",
  ajuda: "menu", help: "menu",
  // tiktok
  ttk: "tiktok", tikdl: "tiktok", tiktokvideo: "tiktok",
  tiktokmp3: "ttk2", ttkaudio: "ttk2", ttkmp3: "ttk2",
  autotiktok: "autottk", autotiktokaudio: "autottk2", autottkmp3: "autottk2",
  // (aliases dl/download removidos junto com o comando baixar)
  // utilidades
  dolar: "cotacao", euro: "cotacao", btc: "cotacao", bitcoin: "cotacao", moeda: "cotacao",
  tempo: "clima", previsao: "clima", weather: "clima",
  translate: "traduzir", trad: "traduzir", tr: "traduzir",
  lyrics: "letra", letrada: "letra",
  stickergif: "togif", figparagif: "togif", gifig: "togif",
  // casamento
  pedir: "namorar", pedirnamoro: "namorar",
  divorcio: "separar", divorciar: "separar", terminar: "separar",
  minhadupla: "dupla",
  // admin / restrições
  admin: "admins", adms: "admins",
  statuscmd: "cmdstatus",
  // botões
  "botões": "botoes", botoesconfig: "botoes", btnconfig: "botoes",
  // ia
  // aniversario
  aniversariogp: "anivergp",
  // foguinho
  fogo: "foguinho", fogos: "foguinhos", listfoguinho: "foguinhos", horariosfoguinho: "foguinhos",
  addfoguinho: "foguinhohora", fogohora: "foguinhohora",
  rmfoguinho: "removerfoguinho", delfoguinho: "removerfoguinho",
  // info do grupo
  ginfo: "infogrupo", grupoinfo: "infogrupo", gifo: "infogrupo",
  niver: "aniversario", "aniversário": "aniversario", birthday: "aniversario",
  jdv: "velha", jogodavelha: "velha", memory: "memoria", dinorunner: "dino",
  nivers: "aniversarios", "aniversários": "aniversarios", listaniver: "aniversarios",
  // take / rvisu
  steal: "take", roubar: "take", roubarfig: "take", robarfig: "take",
  revelarvisu: "rvisu", vervisu: "rvisu", rvvisu: "rvisu", vvisu: "rvisu",
  // aluguel
  aluguelmenu: "menualuguel", menurent: "menualuguel", rentmenu: "menualuguel",
  addaluguel: "addrent", alugar2: "addrent",
  listaraluguel: "listrent", alugueis: "listrent", rentlist: "listrent",
  rmrent: "delrent", delaluguel: "delrent",
  linkrent: "verlink", grouplink: "verlink",
};

export { INFOS, APELIDOS };
