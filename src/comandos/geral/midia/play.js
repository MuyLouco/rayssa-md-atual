import { criarComandoPlayInterativo } from "./playInterativo.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/midia/play.js
//   Thumb + DOIS quick_reply visíveis no resultado principal:
//   "Baixar áudio" e "Baixar vídeo" + lista de similares.
// ════════════════════════════════════════════════════════

export default criarComandoPlayInterativo({
  nome:    'play',
  aliases: [],
  tipo:    'mp3',
  desc:    'Busca no YouTube: escolha rápida entre áudio ou vídeo + resultados similares 🎵🎬',
});
