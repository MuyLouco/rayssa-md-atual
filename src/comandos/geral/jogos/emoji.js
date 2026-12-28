import { criarJogoLocal } from "./_perguntasLocais.js";
export const TIPO = "emoji";
const { iniciar, jogada } = criarJogoLocal(TIPO);
export { jogada };
const MANUAL = "🎮 Inicie o jogo com !emoji e responda no chat. Outros membros: !participar.";
export default { nome: "emoji", aliases: ["adivinhaemoji","emojistart"], soGrupo: true, manual: MANUAL, executar: iniciar };
