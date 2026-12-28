import { criarJogoLocal } from "./_perguntasLocais.js";
export const TIPO = "quiz";
const { iniciar, jogada } = criarJogoLocal(TIPO);
export { jogada };
const MANUAL = "📚 *QUIZ LOCAL* — !quiz ou !quiz geral 5. Responda com 1–4 ou A–D.";
export default [{ nome: "quiz", aliases: ["quizstart"], soGrupo: true, manual: MANUAL, executar: iniciar }, {nome:"ajudaquiz", aliases:["quizajuda","quizhelp"], executar:ctx=>ctx.reply(MANUAL)}];
