import { criarComandoPlayInterativo } from "./playInterativo.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/midia/play4.js
//   Igual o !play/!play2/!play3, só que manda o VÍDEO em
//   formato de DOCUMENTO — o mp4 já vem embutido na própria
//   mensagem (não é link pra baixar depois).
// ════════════════════════════════════════════════════════

export default criarComandoPlayInterativo({
  nome:    'play4',
  aliases: [],
  tipo:    'docvideo',
  desc:    'Busca no YouTube: thumb + botão de download + lista de resultados 📹 (vídeo em doc)',
});
