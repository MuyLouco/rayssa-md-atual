import { criarJogoLocal } from "./_perguntasLocais.js";
export const TIPO = "bandeira";
const { iniciar, jogada } = criarJogoLocal(TIPO);
export { jogada };
const MANUAL = "🎮 Inicie o jogo com !bandeira e responda no chat. Outros membros: !participar.";
export default { nome: "bandeira", aliases: ["adivinhabandeira"], soGrupo: true, manual: MANUAL, executar: iniciar };
