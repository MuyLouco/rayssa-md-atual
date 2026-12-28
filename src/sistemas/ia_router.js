// Roteamento de intenções local. Nenhuma solicitação é enviada a serviços externos.
const RE_URL_PDF   = /(https?:\/\/\S+\.pdf\S*)/i;
const RE_VERBO_CRIA = /\b(gera|gere|gerar|criar?|cria|faz(?:e[rr])?|desenh\w*|compõe|comp[oõ]e|manda)\b/i;
const RE_IMAGEM     = /\b(imagem|foto|desenho|figura)\b/i;
const RE_MUSICA      = /\b(m[uú]sica|som|beat|faixa|can[cç][aã]o|trilha)\b/i;

function limparAssunto(pergunta, regexAlvo) {
  const limpo = pergunta
    .replace(regexAlvo, "")
    .replace(RE_VERBO_CRIA, "")
    .replace(/^\s*(de|do|da|com|uma|um|pra|para)\s+/i, "")
    .trim();
  return limpo || pergunta;
}

function detectarIntencao(pergunta = "") {
  const texto = String(pergunta);

  const linkPdf = texto.match(RE_URL_PDF);
  if (linkPdf) return { tipo: "pdf", payload: linkPdf[1] };

  if (RE_VERBO_CRIA.test(texto) && RE_IMAGEM.test(texto)) {
    return { tipo: "imagem", payload: limparAssunto(texto, RE_IMAGEM) };
  }

  if (RE_VERBO_CRIA.test(texto) && RE_MUSICA.test(texto)) {
    return { tipo: "musica", payload: limparAssunto(texto, RE_MUSICA) };
  }

  return { tipo: "chat", payload: texto };
}


async function indisponivel() { throw new Error("Recursos de IA externos temporariamente indisponíveis."); }
export { detectarIntencao, indisponivel as chamarGrok, indisponivel as chamarGroq, indisponivel as chamarCopilot, indisponivel as gerarImagemGPT, indisponivel as gerarMusica, indisponivel as lerPdf };
