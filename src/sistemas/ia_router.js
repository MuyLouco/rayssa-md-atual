import axios from "axios";
import { CPK_TOKEN, SYS_API_BASE } from "../config/tokens.js";
import { logger } from "../ferramentas/logger.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — sistemas/ia_router.js                      \\
//   Camada única de acesso às IAs da CloudPaniel + detecção \\
//   de intenção da mensagem (chat / imagem / música / pdf). \\
//   Usado por ia_chat.js (IA por menção). Se um dia trocar   \\
//   de provedor, é só mexer nas funções chamarXxx() abaixo.  \\
// ════════════════════════════════════════════════════════ \\

const CP_BASE  = "https://api.cloudpaniel.com.br";
const TOKEN    = CPK_TOKEN;
const TIMEOUT  = 120000;

// Headers de navegador — sem isso o axios manda "axios/x.x.x" como
// User-Agent e a proteção anti-bot do CloudPaniel derruba a conexão
// (502) ou deixa a requisição travada até estourar o timeout.
const HEADERS = {
  "User-Agent":      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  "Accept":          "application/json, text/plain, */*",
  "Accept-Language": "pt-BR,pt;q=0.9",
  "Referer":         "https://cloudpaniel.com.br/",
};

// 502/503/504 = erros de gateway/timeout padrão. 520/521/522/524 = erros
// genéricos do Cloudflare ("origem devolveu algo inesperado" / fora do ar
// um instante) — na prática, quase sempre transitórios também, então vale
// a pena tentar de novo em vez de já devolver erro pro usuário.
const STATUS_RETRIAVEIS = [502, 503, 504, 520, 521, 522, 524];

// Helper único pra toda chamada HTTP: aplica headers (por chamada, com
// fallback pros de CloudPaniel), timeout e uma retentativa em erro
// transitório (502/503/504/520-524/timeout), além de logar o erro
// completo (status + corpo) pra facilitar debug.
// `config.headers` (se vier) tem prioridade — usado pro Copilot/systemzone,
// que NÃO deve levar os headers disfarçados de navegador da CloudPaniel
// (Referer de domínio errado bate na proteção do Cloudflare deles e
// derruba a conexão com 520).
async function requisitar(config, tentativa = 1) {
  const { headers: headersOverride, ...restoConfig } = config;
  try {
    return await axios({ ...restoConfig, timeout: TIMEOUT, headers: headersOverride ?? HEADERS });
  } catch (e) {
    const status = e?.response?.status;
    const ehRetriavel = STATUS_RETRIAVEIS.includes(status) || e.code === "ECONNABORTED";

    logger.error?.(
      `[IA_ROUTER] ${config.method?.toUpperCase() || "GET"} ${config.url} ` +
      `→ status=${status || e.code || "?"} tentativa=${tentativa} ` +
      `corpo=${JSON.stringify(e?.response?.data)?.slice(0, 300)}`
    );

    if (ehRetriavel && tentativa < 2) {
      await new Promise((r) => setTimeout(r, 1500));
      return requisitar(config, tentativa + 1);
    }

    throw new Error(
      status
        ? `API retornou erro ${status}. Tenta de novo daqui a pouco.`
        : (e.code === "ECONNABORTED" ? "A API demorou demais pra responder." : e.message)
    );
  }
}

// ── Detecção de intenção ─────────────────────────────────
// Heurística simples por palavra-chave — sem gastar uma chamada
// de IA só pra classificar. Ordem importa: pdf > imagem > música > chat.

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

// ── Chamadas às rotas ─────────────────────────────────────

// Motor principal de texto (busca web ativa por padrão).
async function chamarGrok(prompt) {
  const { data } = await requisitar({
    method: "get",
    url:    `${CP_BASE}/api/ai/grok/texto`,
    params: { prompt, Token: TOKEN },
  });
  if (!data?.ok) throw new Error(data?.error?.message || "Falha na resposta do Grok.");
  return data.text;
}

// Fallback de texto, caso o Grok falhe (Llama 3.3 70B via Groq).
async function chamarGroq(prompt, model = "pro") {
  const { data } = await requisitar({
    method: "get",
    url:    `${CP_BASE}/api/ai/groq`,
    params: { prompt, model, Token: TOKEN },
  });
  if (!data?.ok) throw new Error(data?.error?.message || "Falha na resposta do Groq.");
  return data.text;
}

// Motor Copilot (GPT-5) via API systemzone.store — rota confirmada
// /api/copilot2, formato { status, result }. Usado tanto pelo comando
// !copilot quanto pela IA por menção (ia_chat.js) como motor de texto.
// IMPORTANTE: NÃO usa os headers disfarçados de navegador (esses são só
// pra CloudPaniel) — mandar Referer de cloudpaniel.com.br pra um domínio
// diferente (systemzone.store) trava na proteção do Cloudflare deles e
// derruba a conexão com 520, mesmo com a rota certa.
async function chamarCopilot(prompt) {
  const { data } = await requisitar({
    method:  "get",
    url:     `${SYS_API_BASE}/api/copilot2`,
    params:  { text: prompt, model: "gpt-5" },
    headers: { "Accept": "application/json, text/plain, */*" },
  });
  if (!data?.status || !data?.result) throw new Error("Sem resposta do Copilot.");
  return data.result;
}

// Geração de imagem (GPT Image).
async function gerarImagemGPT(prompt) {
  const { data } = await requisitar({
    method: "get",
    url:    `${CP_BASE}/api/ai/chatgpt-imagem`,
    params: { prompt, Token: TOKEN },
  });
  if (!data?.ok) throw new Error(data?.error?.message || "Falha na geração da imagem.");
  const url = data.image_url || data.download_url || data.url;
  if (!url) throw new Error("API não retornou URL da imagem.");
  return url;
}

// Geração de música original (Lyria).
async function gerarMusica(prompt) {
  const { data } = await requisitar({
    method: "get",
    url:    `${CP_BASE}/api/ai/gemini/musica`,
    params: { prompt, Token: TOKEN },
  });
  if (!data?.ok) throw new Error(data?.error?.message || "Falha na geração da música.");
  if (!data.mp3_url && !data.mp4_url) throw new Error("API não retornou mídia.");
  return { mp3Url: data.mp3_url || null, mp4Url: data.mp4_url || null };
}

// Leitura/resumo de PDF a partir de uma URL.
async function lerPdf(url) {
  const { data } = await requisitar({
    method: "post",
    url:    `${CP_BASE}/api/ai/pdf/read`,
    params: { url, Token: TOKEN },
  });
  if (!data?.ok) throw new Error(data?.error?.message || "Falha ao processar o PDF.");
  if (!data.text) throw new Error("API não retornou texto do PDF.");
  return data.text;
}

export {
  detectarIntencao,
  chamarGrok,
  chamarGroq,
  chamarCopilot,
  gerarImagemGPT,
  gerarMusica,
  lerPdf,
};
