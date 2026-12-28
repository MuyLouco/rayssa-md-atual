const JOGOS = [
  ["Jogo da Velha", "velha"], ["Memory Match", "memoria"], ["Dino Runner", "dino"],
  ["Charada", "charada"], ["Adivinhe pelo emoji", "emoji"], ["Adivinhe a bandeira", "bandeira"],
  ["Quiz", "quiz"], ["Forca", "forca"], ["Wordle", "wordle"],
  ["Mastermind", "mastermind"], ["Ligue 4", "ligue4"], ["Campo Minado", "campominado"], ["Simon", "simon"]
];
export default {
  nome: "jogos", aliases: ["lista-jogos", "listajogos"],
  executar: async ctx => ctx.reply(["🕹️ *RAYSSA ARCADE*", "", ...JOGOS.map(([nome, cmd]) => `• *${nome}* — ${ctx.prefixo || "!"}${cmd}`)].join("\n"))
};
