// ════════════════════════════════════════════════════════ \\
//   RAY MD — sistemas/ia_format.js                         \\
//   Formatação + anti-duplicação para respostas de IA.     \\
//   Usado por: ia_chat.js (IA por menção). Centralizado     \\
//   aqui pra não duplicar lógica quando o motor mudar.       \\
// ════════════════════════════════════════════════════════ \\

import { logger } from "../ferramentas/logger.js";

// ── Anti-duplicação ──────────────────────────────────────
// Corrige o bug da API (systemzone.store) devolvendo o texto todo colado
// várias vezes — inclusive fundido no meio de palavra, sem espaço, quando
// o resultado é montado a partir de pedaços de streaming concatenados
// errado do lado deles (ex: "...prêmios individuais como indicações" +
// "Neymar é um jogador brasileiro..." grudados sem separador nenhum).
//
// Estratégia: dedup GLOBAL por sentença (não só adjacente). Quebra o texto
// em sentenças aproximadas, detecta quando uma sentença longa na verdade
// tem, colado no meio, o início de uma sentença já vista antes (fusão sem
// separador) e corta ali; depois remove qualquer sentença cujo conteúdo
// normalizado já apareceu antes, não importa a distância no texto.
function removerRepeticoes(texto = "") {
  let t = String(texto).trim();
  if (!t) return t;

  const norm = (s) => s
    .toLowerCase()
    .replace(/\(\(\d+\)\)/g, "")            // remove marcadores de citação ((14))
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

  // Caso 1: bloco inteiro tiling exato (texto = mesmo bloco N vezes)
  for (let len = Math.floor(t.length / 2); len >= 8; len--) {
    if (t.length % len !== 0) continue;
    const bloco = t.slice(0, len);
    let repetiu = true;
    for (let i = len; i < t.length; i += len) {
      if (t.slice(i, i + len) !== bloco) { repetiu = false; break; }
    }
    if (repetiu) { t = bloco.trim(); break; }
  }

  // Caso 2: dedup global por sentença, com correção de fusão sem separador
  const sentencas = t.match(/[^.!?]+[.!?]*\s*/g) || [t];
  const vistasNorm = new Set();
  const aceitas = []; // guarda as sentenças já mantidas (texto original)

  for (let bruta of sentencas) {
    let s = bruta.trim();
    if (!s) continue;

    // Fusão sem separador: essa sentença longa começa com o resto de uma
    // frase truncada e, colado, já traz o início de uma sentença aceita
    // anteriormente. Procura a "assinatura" (primeiros ~20 chars) de cada
    // sentença já aceita dentro de "s" (fora da posição 0) e corta ali.
    for (const jaAceita of aceitas) {
      const assinatura = jaAceita.slice(0, 20);
      if (assinatura.length < 12) continue;
      const idx = s.indexOf(assinatura, 1);
      if (idx > 0) {
        s = s.slice(0, idx).trim();
        break;
      }
    }
    if (!s) continue;

    const chave = norm(s);
    if (!chave) { aceitas.push(s); continue; } // sem letras/números pra comparar, mantém
    if (vistasNorm.has(chave)) continue; // já vimos essa sentença antes -> descarta
    vistasNorm.add(chave);
    aceitas.push(s);
  }

  t = aceitas.join(" ").replace(/\s+([.,!?;:])/g, "$1");

  // Pós-processamento: descarta resíduos truncados que sobraram do corte de
  // fusão (não terminam em pontuação, são curtos demais, ou são só o
  // prefixo de outra sentença aceita mais completa) — normalmente é lixo
  // de duplicata, não conteúdo novo de verdade.
  const semResiduo = [];
  for (let i = 0; i < aceitas.length; i++) {
    const atual = aceitas[i];
    const ehUltima = i === aceitas.length - 1;
    const semPontuacaoFinal = !/[.!?]\s*$/.test(atual);
    const poucasPalavras = atual.trim().split(/\s+/).length <= 6;
    const chaveAtual = norm(atual);
    const ehPrefixoDeOutra = aceitas.some(
      (outra, j) => j !== i && outra.length > atual.length && norm(outra).startsWith(chaveAtual)
    );
    if (!ehUltima && semPontuacaoFinal && (poucasPalavras || ehPrefixoDeOutra)) {
      continue; // descarta — resíduo truncado de fusão
    }
    semResiduo.push(atual);
  }

  t = semResiduo.join(" ").replace(/\s+([.,!?;:])/g, "$1");

  return t.replace(/🩷/g, "").replace(/[ \t]{2,}/g, " ").trim();
}

// ── Detecção de "limite de uso atingido" da API terceira ─
// A API (freekey) às vezes devolve essa mensagem NO CAMPO DE TEXTO da
// resposta, como se fosse a própria IA falando. Isso não pode ser
// repassado direto pro usuário (confunde com o VIP de verdade do bot).
function respostaEhLimiteAtingido(texto = "") {
  const t = String(texto || "").toLowerCase();
  return (
    t.includes("usage limit has been reached") ||
    t.includes("free usage limit") ||
    (t.includes("upgrade") && t.includes("vip")) ||
    t.includes("limite de uso") ||
    t.includes("rate limit")
  );
}

// ── Formatação de código pro WhatsApp ────────────────────
// WhatsApp só suporta ``` monospace ``` sem tag de linguagem — remove a
// linguagem (```js -> ```) mas preserva o conteúdo do bloco intacto.
function formatarBlocosCodigo(texto = "") {
  return String(texto).replace(/```[\w+-]*\n?([\s\S]*?)```/g, (_, codigo) => {
    const limpo = codigo.replace(/^\n+/, "").replace(/\n+$/g, "");
    return "```\n" + limpo + "\n```";
  });
}

// ── Formatação de tabela markdown ────────────────────────
// WhatsApp não renderiza tabelas — converte "| a | b |" em uma lista
// legível dentro de um bloco monospace, linha a linha.
function formatarTabelasMarkdown(texto = "") {
  const linhas = String(texto).split("\n");
  const saida = [];
  let bufferTabela = [];
  let cabecalho = null;

  const fecharTabela = () => {
    if (!bufferTabela.length) return;
    const linhasDados = bufferTabela.filter((l) => !/^\|?[\s:|-]+\|?$/.test(l));
    const blocos = linhasDados.map((l) => {
      const celulas = l.split("|").map((c) => c.trim()).filter((c, i, arr) => !(i === 0 && c === "") && !(i === arr.length - 1 && c === ""));
      if (cabecalho && celulas.length === cabecalho.length) {
        return cabecalho.map((h, i) => `${h}: ${celulas[i] ?? ""}`).join(" | ");
      }
      return celulas.join(" | ");
    });
    if (!cabecalho && blocos.length) {
      cabecalho = bufferTabela[0]?.split("|").map((c) => c.trim()).filter(Boolean) || null;
    }
    saida.push("```\n" + blocos.join("\n") + "\n```");
    bufferTabela = [];
    cabecalho = null;
  };

  for (const linha of linhas) {
    if (/^\|.+\|\s*$/.test(linha) || /^\|?[\s:|-]{3,}\|?$/.test(linha)) {
      if (!bufferTabela.length && /^\|.+\|\s*$/.test(linha)) {
        cabecalho = linha.split("|").map((c) => c.trim()).filter(Boolean);
      }
      bufferTabela.push(linha);
    } else {
      fecharTabela();
      saida.push(linha);
    }
  }
  fecharTabela();

  return saida.join("\n");
}

// ── Pipeline completo aplicado em toda resposta de IA ────
function formatarRespostaIA(textoOriginal = "") {
  let t = String(textoOriginal || "").trim();
  if (!t) return t;

  // Protege blocos de código durante a remoção de repetição (não queremos
  // "corrigir" código legítimo que se repete de propósito).
  const codeBlocks = [];
  t = t.replace(/```[\w+-]*\n?[\s\S]*?```/g, (m) => {
    codeBlocks.push(m);
    return `__CODEBLOCK_${codeBlocks.length - 1}__`;
  });

  t = removerRepeticoes(t);
  t = formatarTabelasMarkdown(t);

  t = t.replace(/__CODEBLOCK_(\d+)__/g, (_, i) => codeBlocks[Number(i)]);
  t = formatarBlocosCodigo(t);

  return t.trim();
}

// ── Envio em AI Rich (ctx.envio.aiRich) ──────────────────
// Mesmo padrão de parsing usado no !claude (agora adaptado pro
// Copilot/rayssaIA): quebra a resposta CRUA da IA em blocos de
// código (```lang\n...```, preservando a linguagem), tabelas
// markdown ("| a | b |") e texto corrido, na ordem em que aparecem
// — depois monta tudo num único builder AIRich
// (addText/addCode/addTable) e envia de uma vez. Se o AIRich não
// estiver disponível no ambiente, cai pro texto normal
// (formatarRespostaIA + ctx.reply), sem perder a resposta.

// Protege blocos de código (não deixa a dedup "corrigir" código de
// propósito repetitivo) e devolve depois de rodar a dedup no resto.
function _protegerCodigo(texto) {
  const codeBlocks = [];
  const t = String(texto).replace(/```[\w+-]*\n?[\s\S]*?```/g, (m) => {
    codeBlocks.push(m);
    return `__CODEBLOCK_${codeBlocks.length - 1}__`;
  });
  return { t, codeBlocks };
}
function _restaurarCodigo(texto, codeBlocks) {
  return texto.replace(/__CODEBLOCK_(\d+)__/g, (_, i) => codeBlocks[Number(i)]);
}

// Quebra a resposta crua em partes ordenadas: { tipo: 'codigo', linguagem, conteudo }
// | { tipo: 'tabela', linhas } | { tipo: 'texto', conteudo }
function segmentarRespostaIA(textoOriginal = "") {
  let t = String(textoOriginal || "").trim();
  if (!t) return [];

  // Dedup global protegendo os blocos de código antes.
  const { t: semCodigo, codeBlocks } = _protegerCodigo(t);
  t = _restaurarCodigo(removerRepeticoes(semCodigo), codeBlocks);

  const partes = [];
  const blocos = t.split(/(```[\w+-]*\n[\s\S]*?```)/g);

  for (const bloco of blocos) {
    if (!bloco || !bloco.trim()) continue;

    // ── Bloco de código (preserva a linguagem, se veio) ──────
    const matchCodigo = bloco.match(/^```([\w+-]*)\n([\s\S]*?)```$/);
    if (matchCodigo) {
      const linguagem = matchCodigo[1] || "";
      const codigo = matchCodigo[2].replace(/\n+$/g, "").trim();
      if (codigo) partes.push({ tipo: "codigo", linguagem, conteudo: codigo });
      continue;
    }

    // ── Tabela markdown dentro do trecho de texto ─────────────
    if (/^\|.+\|/m.test(bloco)) {
      const linhas = bloco.split("\n");
      let bufferTexto  = [];
      let bufferTabela = [];
      let dentroTabela = false;

      const fecharTexto = () => {
        const txt = bufferTexto.join("\n").trim();
        if (txt) partes.push({ tipo: "texto", conteudo: txt });
        bufferTexto = [];
      };
      const fecharTabela = () => {
        if (!bufferTabela.length) return;
        const linhasTabela = bufferTabela
          .filter((l) => !/^\|[-:\s|]+\|/.test(l))
          .map((l) => l.split("|").filter((_, i, a) => i > 0 && i < a.length - 1).map((c) => c.trim()));
        if (linhasTabela.length) partes.push({ tipo: "tabela", linhas: linhasTabela });
        bufferTabela = [];
        dentroTabela = false;
      };

      for (const linha of linhas) {
        if (/^\|.+\|/.test(linha) || /^\|[-:\s|]+\|/.test(linha)) {
          fecharTexto();
          bufferTabela.push(linha);
          dentroTabela = true;
        } else {
          if (dentroTabela) fecharTabela();
          bufferTexto.push(linha);
        }
      }
      fecharTabela();
      fecharTexto();
      continue;
    }

    partes.push({ tipo: "texto", conteudo: bloco.trim() });
  }

  if (!partes.length) partes.push({ tipo: "texto", conteudo: t });
  return partes;
}

// Envia a resposta crua da IA sempre em texto normal do WhatsApp
// (formatarRespostaIA + ctx.reply). AIRich foi desativado aqui de
// propósito — dava trabalho demais garantir que ele carregasse certo
// no ambiente (ffmpeg, fluent-ffmpeg, versão do Baileys etc), e texto
// puro sempre funciona. Se um dia quiser reativar, é só voltar a
// chamar ctx.envio.aiRich(...) aqui dentro.
async function enviarTextoAIRich(ctx, textoOriginal, quoted) {
  const bruto = String(textoOriginal || "").trim();
  if (!bruto) return;
  await ctx.reply(formatarRespostaIA(bruto));
}

export {
  removerRepeticoes, formatarBlocosCodigo, formatarTabelasMarkdown,
  formatarRespostaIA, respostaEhLimiteAtingido,
  segmentarRespostaIA, enviarTextoAIRich,
};
