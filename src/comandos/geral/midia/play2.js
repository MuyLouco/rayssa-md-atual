import { criarComandoPlayInterativo } from "./playInterativo.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/midia/play2.js
//   Igual o !play, só que tudo em MP4 (vídeo).
// ════════════════════════════════════════════════════════

export default criarComandoPlayInterativo({
  nome:    'play2',
  aliases: [],
  tipo:    'mp4',
  desc:    'Busca no YouTube: thumb + botão de download + lista de resultados 🎬 (tudo MP4)',
});
