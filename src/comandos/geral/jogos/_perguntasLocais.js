import { getSessao, setSessao, delSessao } from "../../../sistemas/jogos.js";

const charadas = [
  ["O que tem dentes, mas não morde?", ["pente"]],
  ["O que sobe quando a chuva desce?", ["guarda-chuva", "guarda chuva"]],
  ["O que tem mãos, mas não consegue aplaudir?", ["relogio", "relógio"]],
  ["O que fica maior quanto mais se tira dele?", ["buraco"]],
  ["O que corre sem pernas e tem leito sem cama?", ["rio"]],
  ["O que tem pescoço, mas não tem cabeça?", ["garrafa"]],
  ["O que quebra quando você fala seu nome?", ["silencio", "silêncio"]],
  ["O que você pode pegar, mas não jogar?", ["resfriado", "gripe"]]
];
const banco = {
  emoji: [
    ["🌧️ + ☀️", "Arco-íris", "Tempestade", "Neve", "Vento"],
    ["🐝 + 🍯", "Mel", "Café", "Pipoca", "Leite"],
    ["🧊 + 🍵", "Chá gelado", "Sopa", "Sorvete", "Café quente"],
    ["🌙 + 🛏️", "Dormir", "Correr", "Cozinhar", "Nadar"],
    ["🏀 + 🏆", "Basquete", "Futebol", "Vôlei", "Tênis"],
    ["📚 + 🏫", "Escola", "Cinema", "Praia", "Mercado"]
  ],
  bandeira: [
    ["🇧🇷", "Brasil", "Argentina", "México", "Portugal"],
    ["🇯🇵", "Japão", "China", "Canadá", "Coreia do Sul"],
    ["🇨🇦", "Canadá", "Dinamarca", "Suíça", "Áustria"],
    ["🇿🇦", "África do Sul", "Nigéria", "Egito", "Marrocos"],
    ["🇦🇺", "Austrália", "Nova Zelândia", "Reino Unido", "Estados Unidos"],
    ["🇵🇹", "Portugal", "Espanha", "Itália", "França"],
    ["🇦🇷", "Argentina", "Uruguai", "Chile", "Colômbia"],
    ["🇫🇷", "França", "Bélgica", "Alemanha", "Países Baixos"]
  ],
  quiz: [
    ["Quantos minutos há em duas horas?", "120", "90", "60", "180"],
    ["Qual é o maior planeta do Sistema Solar?", "Júpiter", "Saturno", "Terra", "Marte"],
    ["Qual é a capital do Brasil?", "Brasília", "São Paulo", "Rio de Janeiro", "Salvador"],
    ["Qual instrumento mede a temperatura?", "Termômetro", "Microscópio", "Barômetro", "Bússola"],
    ["Que animal é conhecido por ter uma tromba?", "Elefante", "Girafa", "Zebra", "Leão"],
    ["Quanto é 9 × 8?", "72", "63", "81", "64"],
    ["Qual é o oceano entre a América e a Europa?", "Atlântico", "Pacífico", "Índico", "Ártico"],
    ["Qual é o símbolo químico da água?", "H₂O", "CO₂", "O₂", "NaCl"],
    ["Quantos lados tem um hexágono?", "6", "5", "7", "8"],
    ["Qual país fica no continente africano?", "Egito", "Peru", "Japão", "Noruega"],
    ["Em que direção o Sol nasce, aproximadamente?", "Leste", "Oeste", "Norte", "Sul"],
    ["Qual destes animais é um mamífero?", "Golfinho", "Tubarão", "Sardinha", "Polvo"]
  ]
};
const normalizar = s => String(s || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[!?.,]+$/g, "").trim();
function embaralhar(itens) {
  const a = [...itens];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
function pergunta(tipo, item) {
  if (tipo === "charada") return { enunciado: item[0], respostas: item[1] };
  return { enunciado: item[0], opcoes: embaralhar(item.slice(1)), resposta: item[1] };
}
function textoPergunta(sess) {
  const q = sess.perguntas[sess.indice];
  return [`🎮 *${sess.tipo.toUpperCase()}* — ${sess.indice + 1}/${sess.perguntas.length}`, "", q.enunciado,
    ...(q.opcoes || []).map((v, i) => `${i + 1}. ${v}`), "",
    q.opcoes ? "Responda com 1–4 ou A–D." : "Responda diretamente no chat.", "Outros membros: !participar"].join("\n");
}
export function criarJogoLocal(tipo) {
  async function iniciar(ctx) {
    const gid = ctx.jid || ctx.from;
    if (getSessao(gid, tipo)) return ctx.reply(`⚠️ Já existe um jogo de ${tipo} ativo.`);
    const args = ctx.args || [];
    if (tipo === "quiz" && args[0] && !/^\d+$/.test(args[0]) && normalizar(args[0]) !== "geral") {
      return ctx.reply("📚 O quiz local está disponível na categoria geral. Use !quiz geral 5.");
    }
    const n = tipo === "quiz" ? Math.max(1, Math.min(banco.quiz.length, Number.parseInt(/^\d+$/.test(args[0] || "") ? args[0] : args[1], 10) || 5)) : 1;
    const itens = tipo === "charada" ? charadas : banco[tipo];
    const sess = { tipo, jogadores: [{ jid: ctx.autorJid, num: ctx.autorNumber }], perguntas: embaralhar(itens).slice(0, n).map(x => pergunta(tipo, x)), indice: 0, placar: {} };
    setSessao(gid, tipo, sess);
    try { await ctx.reply(textoPergunta(sess)); } catch (err) { delSessao(gid, tipo); throw err; }
  }
  async function jogada(ctx, sess, texto) {
    if (sess.tipo !== tipo || !Array.isArray(sess.perguntas)) return false;
    const q = sess.perguntas[sess.indice];
    if (!q) return false;
    const gid = ctx.jid || ctx.from;
    const t = normalizar(texto);
    let certo;
    if (q.opcoes) {
      if (!/^[1-4a-d]$/.test(t)) return false;
      const i = /[a-d]/.test(t) ? t.charCodeAt(0) - 97 : Number(t) - 1;
      certo = q.opcoes[i] === q.resposta;
    } else {
      if (!q.respostas.some(x => normalizar(x) === t)) return false;
      certo = true;
    }
    if (certo) {
      const key = ctx.autorNumber || ctx.autorJid || "participante";
      sess.placar[key] = (sess.placar[key] || 0) + 1;
    }
    const resposta = q.resposta || q.respostas[0];
    const msg = certo ? "✅ Acertou!" : `❌ A resposta correta era *${resposta}*.`;
    sess.indice++;
    if (sess.indice >= sess.perguntas.length) {
      const pontos = Object.values(sess.placar).reduce((a, n) => a + n, 0);
      delSessao(gid, tipo);
      await ctx.reply(`${msg}\n🏁 Jogo encerrado — ${pontos}/${sess.perguntas.length} acertos.`);
    } else {
      setSessao(gid, tipo, sess);
      await ctx.reply(`${msg}\n\n${textoPergunta(sess)}`);
    }
    return true;
  }
  return { iniciar, jogada };
}
