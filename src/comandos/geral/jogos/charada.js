import { criarJogoLocal } from "./_perguntasLocais.js";
export const TIPO = "charada";
const { iniciar, jogada } = criarJogoLocal(TIPO);
export { jogada };
const MANUAL = "🎮 Inicie o jogo com !charada e responda no chat. Outros membros: !participar.";
export default { nome: "charada", aliases: ["iniciarcharada"], soGrupo: true, manual: MANUAL, executar: iniciar };
