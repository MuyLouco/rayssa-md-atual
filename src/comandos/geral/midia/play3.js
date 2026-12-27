import { criarComandoPlayInterativo } from "./playInterativo.js";

// ════════════════════════════════════════════════════════
//   RAYSSA MD — comandos/geral/midia/play3.js
//   Igual o !play/!play2, só que manda tudo em áudio no
//   formato de DOCUMENTO — o arquivo já vem embutido na
//   própria mensagem (não é link pra baixar depois).
// ════════════════════════════════════════════════════════

export default criarComandoPlayInterativo({
  nome:    'play3',
  aliases: [],
  tipo:    'doc',
  desc:    'Busca no YouTube: thumb + botão de download + lista de resultados 📄 (áudio em doc)',
});
