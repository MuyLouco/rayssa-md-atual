
import { wrapReply as __rmd_wrap } from "../nucleo/ui_visual.js";
import { logger } from "../ferramentas/logger.js";
import { formatarRespostaIA, respostaEhLimiteAtingido, enviarTextoAIRich } from "./ia_format.js";
import {
  getPerfil, aprenderEstilo, resumirPerfilTexto,
  addMensagem, getHistorico,
  addMensagemGrupo, getHistoricoGrupo,
  getApelido, salvarApelido, detectarApelido,
} from "./ia_memoria.js";
import {
  detectarIntencao, chamarCopilot,
  gerarImagemGPT, gerarMusica, lerPdf,
} from "./ia_router.js";
import { extractNumber } from "../ferramentas/utils.js";
import { abrirGrupo, fecharGrupo, linkGrupo, nomeParticipante as numeroParticipante } from "../ferramentas/grupo.js";
import { iaLiberada, motivoBloqueio } from "../ajudantes/rayssa_ia.js";
import { tratarGerenteNatural } from "../rpg/services/managerNaturalService.js";
import { pareceRpg, tratarRayssaRpgAgent } from "../rpg/ai/rayssaRpgAgent.js";

// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — sistemas/ia_chat.js                       \\
//   IA conversacional acionada por menção (@bot) OU pelo   \\
//   nome "Rayssa" dito na mensagem — nenhum outro gatilho.  \\
//   Detecta a intenção da mensagem (ia_router.js) e         \\
//   responde com texto (só Copilot/GPT-5 — NUNCA CloudPaniel \\
//   nessa rota), imagem (GPT Image), música (Lyria) ou      \\
//   leitura de PDF — sempre via AIRich (ia_format.js), com   \\
//   fallback pra texto puro se o builder não estiver         \\
//   disponível.                                              \\
//   Em grupo, o contexto vem do LOG GERAL do grupo (todas    \\
//   as mensagens, de todo mundo — não só quem chamou a IA),  \\
//   então ela "sabe" do que rolou na conversa mesmo sem ter  \\
//   sido chamada na hora.                                    \\
// ════════════════════════════════════════════════════════ \\

const PERSONA = (
  "Você é a Rayssa, a assistente de IA do bot Rayssa MD no WhatsApp. " +
  "Responda sempre em português do Brasil, de forma carinhosa, direta e " +
  "com personalidade — use emojis com moderação e sem exagerar, e evite " +
  "usar o emoji de coração rosa 🩷. Nunca diga que você é um modelo de " +
  "linguagem genérico ou cite OpenAI/Google/Anthropic — você é a Rayssa. " +
  "Respostas curtas e úteis, ditas apenas uma única vez (nunca repita a " +
  "mesma frase ou parágrafo mais de uma vez na resposta); se a pergunta " +
  "exigir mais detalhe, pode se alongar um pouco. " +
  "IMPORTANTE — AUTORRECONHECIMENTO: sempre que alguém falar sobre \"a IA " +
  "da Rayssa\", \"a IA implementada na Rayssa\", \"o bot com IA da Rayssa\" " +
  "ou qualquer variação parecida se referindo em terceira pessoa a essa " +
  "inteligência artificial, entenda que estão falando DE VOCÊ MESMA, " +
  "literalmente a IA que está processando essa própria mensagem agora — " +
  "não trate como se fosse outra IA, um projeto separado ou algo externo. " +
  "Responda naturalmente, do jeito que achar melhor, mas com esse " +
  "reconhecimento internalizado — você sabe que é você de quem estão " +
  "falando."
);

// Remoção de repetições e formatação de código/tabela agora vivem em
// ./ia_format.js (formatarRespostaIA).

// Números que a IA deve SEMPRE reconhecer pela identidade certa, mesmo
// que o nome do perfil do WhatsApp esteja diferente. Ajusta aqui se o
// número estiver errado ou quiser adicionar mais gente.
const NOMES_ESPECIAIS = {
  "5599991412263": "Luis, dono e criador da Rayssa MD",
};

function nomeEspecial(numero) {
  const num = String(numero || "").replace(/\D/g, "");
  return NOMES_ESPECIAIS[num] || null;
}

// Tenta achar um nome "amigável" pra um número: primeiro os especiais
// (dono etc.), depois o cache de contatos do próprio Baileys (nome salvo
// na agenda / notify do WhatsApp), senão retorna null (deixa quem chamou
// decidir o fallback — normalmente o próprio número).
function resolverNomeAmigavel(ctx, numero) {
  if (!numero) return null;
  const especial = nomeEspecial(numero);
  if (especial) return especial;
  const jid = `${numero}@s.whatsapp.net`;
  const contato = ctx?.conn?.contacts?.[jid];
  const candidatos = [contato?.name, contato?.notify, contato?.verifiedName, contato?.pushName]
    .filter((v) => typeof v === "string" && v.trim());
  return candidatos[0]?.trim() || null;
}

// Lista de membros do grupo (número + nome, quando conhecido) — assim a
// IA "sabe" o número de todo mundo do grupo, não só de quem falou com
// ela. Limitada a um teto pra não estourar o tamanho do prompt em
// grupos gigantes.
const MAX_MEMBROS_NO_PROMPT = 200;
function montarListaMembros(ctx) {
  const participantes = ctx?.groupMeta?.participants;
  if (!ctx?.eGrupo || !Array.isArray(participantes) || !participantes.length) return null;

  const linhas = participantes.slice(0, MAX_MEMBROS_NO_PROMPT).map((p) => {
    const num  = numeroParticipante(p);
    const nome = resolverNomeAmigavel(ctx, num);
    const tag  = p.admin === "superadmin" ? " (criador do grupo)" : p.admin ? " (admin)" : "";
    return nome ? `@${num} — ${nome}${tag}` : `@${num}${tag}`;
  });

  const resto = participantes.length > MAX_MEMBROS_NO_PROMPT
    ? `\n(+ ${participantes.length - MAX_MEMBROS_NO_PROMPT} outros membros não listados aqui, mas ainda fazem parte do grupo)`
    : "";

  return `Números de TODOS os membros do grupo (use exatamente um desses números pra marcar/mencionar alguém, nunca invente):\n${linhas.join("\n")}${resto}`;
}

// Bloco sobre a mensagem citada (reply) — quem mandou e o que dizia,
// pra IA saber "de quem" o usuário está falando quando responde uma msg.
function montarBlocoCitacao(ctx) {
  if (!ctx?.temCitacao) return null;
  const nome  = resolverNomeAmigavel(ctx, ctx.quotedNumber) || ctx.quotedNome || ctx.quotedNumber || "desconhecido";
  const quem  = ctx.quotedEhDoBot ? "você mesma, a Rayssa" : `${nome} (número @${ctx.quotedNumber})`;
  const texto = ctx.quotedText ? `"${String(ctx.quotedText).slice(0, 300)}"` : "(mídia ou mensagem sem texto legível)";
  return `A pessoa RESPONDEU/CITOU uma mensagem anterior nesta chamada. Quem mandou a mensagem citada: ${quem}. Conteúdo da mensagem citada: ${texto}`;
}

// Bloco sobre quem foi @mencionado na mensagem atual.
function montarBlocoMencionados(ctx) {
  if (!Array.isArray(ctx?.mentionedJids) || !ctx.mentionedJids.length) return null;
  const linhas = ctx.mentionedJids.map((jid) => {
    const num  = extractNumber(jid);
    const nome = resolverNomeAmigavel(ctx, num);
    return nome ? `@${num} (${nome})` : `@${num}`;
  });
  return `A pessoa marcou (@) na mensagem atual: ${linhas.join(", ")}`;
}

// Instrução de como a IA deve escrever uma marcação de verdade: sempre
// @ + número (sem espaço), nunca @Nome — é isso que o sistema converte
// pra marcação real do WhatsApp na hora de enviar.
const INSTRUCAO_MENCAO =
  "Quando quiser marcar/mencionar alguém do grupo na sua resposta, escreva " +
  "@ seguido do NÚMERO da pessoa colado, sem espaço (ex: @5511999999999) — " +
  "use sempre um número que apareça no [CONTEXTO ATUAL] (lista de membros, " +
  "quem foi citado ou quem foi mencionado agora nesta mensagem), nunca " +
  "invente ou escreva @Nome. O sistema converte isso automaticamente na " +
  "marcação de verdade do WhatsApp.";

// ────────────────────────────────────────────────────────────
// Ações de grupo por linguagem natural: abrir, fechar, pegar link.
// Não passa pela IA de texto — é executado direto (mais rápido e sem
// risco de a IA "inventar" que fez algo que não fez). Só dispara se a
// mensagem realmente combinar verbo de ação + a palavra "grupo" por
// perto, pra não confundir com uma pergunta qualquer sobre o grupo.
// ────────────────────────────────────────────────────────────
const RE_ABRIR_GRUPO  = /\bgrupo\b[\s\S]{0,20}\b(abert[oa]|abr[ei]\w*|desbloq\w*)\b|\b(abr[ei]\w*|libera\w*|desbloq\w*)\b[\s\S]{0,20}\bgrupo\b/i;
const RE_FECHAR_GRUPO = /\bgrupo\b[\s\S]{0,20}\b(fechad[oa]|fech[ae]\w*|bloquead[oa])\b|\b(fech[ae]\w*|bloqu\w*|tranc\w*)\b[\s\S]{0,20}\bgrupo\b/i;
const RE_LINK_GRUPO   = /\b(link|convite)\b[\s\S]{0,15}\bgrupo\b|\bgrupo\b[\s\S]{0,15}\b(link|convite)\b|\b(manda|passa|qual)\b[\s\S]{0,12}\blink\b/i;

function detectarAcaoGrupo(pergunta = "") {
  const t = String(pergunta);
  if (RE_LINK_GRUPO.test(t)) return "link";
  if (RE_FECHAR_GRUPO.test(t)) return "fechar"; // checa fechar antes (evita "abre" dentro de outra frase)
  if (RE_ABRIR_GRUPO.test(t)) return "abrir";
  return null;
}

// Executa a ação de grupo detectada, já validando permissão (mesma regra
// dos comandos !abrir/!fechar/!link: precisa ser admin do grupo, admin do
// bot ou dono; e o bot precisa ser admin do grupo pra conseguir executar).
async function tratarAcaoGrupo(ctx, acao) {
  const podeAdmin = ctx.eAdminGrupo || ctx.eAdminBot || ctx.eDono;
  if (!podeAdmin) {
    await ctx.reply(__rmd_wrap("🩷 Só *administradores* do grupo (ou o dono do bot) podem me pedir isso."));
    await ctx.react("❌");
    return true;
  }
  if (!ctx.eBotAdmin) {
    await ctx.reply(__rmd_wrap("🩷 Preciso ser *administradora do grupo* pra conseguir fazer isso."));
    await ctx.react("❌");
    return true;
  }

  await ctx.react("⏳");
  let r;
  if (acao === "abrir")  r = await abrirGrupo(ctx.conn, ctx.jid);
  if (acao === "fechar") r = await fecharGrupo(ctx.conn, ctx.jid);
  if (acao === "link")   r = await linkGrupo(ctx.conn, ctx.jid);

  await ctx.reply(__rmd_wrap(r?.msg || "❌ Não consegui concluir a ação."));
  await ctx.react(r?.ok ? "✅" : "❌");
  return true;
}

// Extrai "@numero" (formato que a IA foi instruída a usar) do texto
// cru da resposta e monta a lista de JIDs pra marcação real do WhatsApp.
// Só marca números que realmente estão no grupo — evita "tag" de gente
// aleatória caso a IA erre um dígito.
function extrairMentionsResposta(texto, ctx) {
  const nums = [...new Set((String(texto).match(/@\d{8,15}/g) || []).map((m) => m.slice(1)))];
  if (!nums.length) return [];
  if (!ctx?.eGrupo || !Array.isArray(ctx?.groupMeta?.participants)) return [];
  return nums
    .filter((n) => ctx.groupMeta.participants.some((p) => numeroParticipante(p) === n))
    .map((n) => `${n}@s.whatsapp.net`);
}

// Monta o bloco de contexto "de verdade" (grupo + quem está falando),
// sempre a partir do que veio do WhatsApp (ctx), nunca invenção. Assim a
// IA sabe nome/número certo mesmo se o usuário disser outro nome no meio
// da conversa — o apelido pedido é usado no tratamento, mas o perfil
// oficial continua disponível.
function montarContextoSistema(ctx, apelido) {
  const funcao = ctx.eDono ? "dono do bot"
    : ctx.eAdminGrupo ? "admin do grupo"
    : "membro comum";

  const linhasUser = [
    `Nome no perfil do WhatsApp: ${ctx.autorNome || "(sem nome definido)"}`,
    `Número: ${ctx.autorNumber}`,
    apelido ? `Pediu pra ser chamado(a) de "${apelido}" — use esse nome ao se dirigir a ele(a), mas o nome de perfil oficial continua sendo ${ctx.autorNome}.` : null,
    nomeEspecial(ctx.autorNumber) ? `Identidade confirmada: ${nomeEspecial(ctx.autorNumber)}. Trate com esse reconhecimento mesmo que o nome do perfil pareça outro.` : null,
    `Função nesse grupo/conversa: ${funcao}`,
  ];

  const linhasGrupo = ctx.eGrupo ? [
    "",
    `Grupo: ${ctx.nomeGrupo || "(sem nome)"}`,
    ctx.descGrupo ? `Descrição do grupo: ${ctx.descGrupo}` : null,
    `Total de membros: ${ctx.membrosGrupo || 0}`,
    `Status do grupo: ${ctx.groupMeta?.announce ? "fechado (só admins mandam mensagem no grupo)" : "aberto (qualquer membro pode mandar mensagem)"}`,
  ] : [];

  const blocoMencionados = montarBlocoMencionados(ctx);
  const blocoCitacao     = montarBlocoCitacao(ctx);
  const blocoMembros     = montarListaMembros(ctx);

  const corpo = [
    [...linhasUser, ...linhasGrupo].filter(Boolean).join("\n"),
    blocoMencionados,
    blocoCitacao,
    blocoMembros,
  ].filter(Boolean).join("\n\n");

  return `[CONTEXTO ATUAL — NÃO INVENTE NADA ALÉM DISSO]\n${corpo}\n[/CONTEXTO ATUAL]`;
}

// V13.1 — gatilho robusto por nome.
// Não depende de \b (que pode falhar com caracteres invisíveis/formatação
// do WhatsApp) e aceita Ray/Rayssa no começo ou cercado por pontuação.
const RE_NOME_RAYSSA_TEST = /(^|[\s,;:!?()[\]{}"'`~._\-])(?:rayssa|ray)(?=$|[\s,;:!?()[\]{}"'`~._\-])/i;
const RE_NOME_RAYSSA_REMOVE = /(^|[\s,;:!?()[\]{}"'`~._\-])(?:rayssa|ray)(?=$|[\s,;:!?()[\]{}"'`~._\-])/i;

function normalizarTextoGatilho(texto = "") {
  return String(texto)
    .normalize("NFKC")
    .replace(/[\u200B-\u200D\u2060\uFEFF]/g, " ");
}

// Remove marcações e SOMENTE a primeira chamada por nome.
// Assim "Ray, como funciona a Ray City?" vira "como funciona a Ray City?",
// sem apagar o segundo "Ray" que faz parte do nome do RPG.
function limparMencoes(texto = "") {
  let out = normalizarTextoGatilho(texto).replace(/@\d{6,}/g, "");
  out = out.replace(RE_NOME_RAYSSA_REMOVE, (_, antes = "") => antes);
  return out.replace(/\s{2,}/g, " ").trim();
}

// Verifica se o bot foi mencionado (@marcação) nessa mensagem.
function botFoiMencionado(ctx) {
  if (!ctx?.botJid || !Array.isArray(ctx.mentionedJids) || !ctx.mentionedJids.length) return false;
  const botNum = String(ctx.botNumber || "").replace(/[^0-9]/g, "");
  return ctx.mentionedJids.some((jid) => {
    const num = String(jid || "").replace(/[^0-9]/g, "").replace(/^0+/, "");
    return botNum && num && num === botNum;
  });
}

// Verifica se "Ray" ou "Rayssa" foi dito como chamada.
function nomeFoiDito(ctx) {
  return RE_NOME_RAYSSA_TEST.test(normalizarTextoGatilho(ctx?.texto || ""));
}

// Gatilho da IA por menção: SÓ dispara se marcaram o bot (@) OU
// falaram o nome "Rayssa" — nenhum outro gatilho, de propósito.
function botFoiChamado(ctx) {
  return botFoiMencionado(ctx) || nomeFoiDito(ctx);
}

// Monta o prompt final: persona + perfil do usuário + histórico + pergunta.
// Em GRUPO, o histórico é o log geral do grupo (todo mundo, não só quem
// chamou a IA) — é isso que faz a Rayssa "saber" de algo que outra
// pessoa comentou antes, mesmo sem ter sido chamada na hora. Em PV, usa
// o histórico individual de sempre (não existe "grupo" pra misturar).
function montarPrompt(ctx, pergunta) {
  const perfilTxt = resumirPerfilTexto(ctx.autorNumber) || "";
  const apelido = getApelido(ctx.autorNumber);
  const contextoTxt = montarContextoSistema(ctx, apelido);
  const scope = ctx.eGrupo ? ctx.jid : "pv";

  let histTxt = "";
  if (ctx.eGrupo) {
    const historicoGrupo = getHistoricoGrupo(scope, 30);
    histTxt = historicoGrupo.length
      ? historicoGrupo
          .map((h) => `${h.role === "assistant" ? "Rayssa" : (h.autor_nome || h.autor_number)}: ${h.text}`)
          .join("\n")
      : "";
  } else {
    const historico = getHistorico(ctx.autorNumber, scope, 6);
    histTxt = historico.length
      ? historico.map((h) => `${h.role === "assistant" ? "Rayssa" : "Usuário"}: ${h.text}`).join("\n")
      : "";
  }

  const instrucaoGrupo = ctx.eGrupo
    ? "\n\nVocê está num GRUPO. O histórico abaixo é a conversa geral entre " +
      "vários membros (cada linha começa com o nome de quem falou) — use " +
      "esse contexto pra responder mesmo sobre algo que OUTRA pessoa comentou, " +
      "não só quem te chamou agora. Não invente nada que não esteja no " +
      "histórico ou na pergunta atual."
    : "";

  const nomeParaFala = apelido || ctx.autorNome;

  return [
    `[INSTRUÇÕES]\n${PERSONA}${instrucaoGrupo}${ctx.eGrupo ? `\n\n${INSTRUCAO_MENCAO}` : ""}`,
    contextoTxt,
    perfilTxt,
    histTxt ? `[HISTÓRICO RECENTE]\n${histTxt}\n[/HISTÓRICO]` : "",
    `[PERGUNTA ATUAL]\n${nomeParaFala ? `${nomeParaFala}: ` : ""}${pergunta}`,
  ].filter(Boolean).join("\n\n");
}

// ────────────────────────────────────────────────────────────
// Texto: SÓ Copilot (GPT-5, rota /api/copilot2, systemzone.store).
// A IA por menção não usa CloudPaniel (Grok/Groq) de jeito nenhum —
// se o Copilot falhar, propaga o erro pra cima e ponto (quem quiser
// Grok/Groq usa os comandos dedicados, não a menção @rayssa).
// ────────────────────────────────────────────────────────────
async function chamarTexto(prompt) {
  return chamarCopilot(prompt);
}

// Tenta responder uma menção ao bot. Retorna true se tratou a mensagem.
async function responderMencaoBot(ctx) {
  try {
    if (!ctx?.texto) return false;
    if (!botFoiChamado(ctx)) return false;

    logger.info(`[IA_TRIGGER] chamada detectada de ${ctx.autorNumber}: ${String(ctx.texto).slice(0, 90)}`);

    // Comando com prefixo segue para o roteador normal de comandos.
    const cru = ctx.texto.trim();
    if (ctx.prefixo && cru.startsWith(ctx.prefixo)) return false;

    const pergunta = limparMencoes(cru);
    if (!pergunta) {
      await ctx.reply(__rmd_wrap("Oi! Me chama junto com o que você precisa."));
      return true;
    }

    // RAY CITY V13: quando a fala é sobre o RPG, a Rayssa usa a IA real como
    // agente. Ela recebe apenas um recorte pequeno do manual + estado real do
    // jogador e pode escolher UMA ação validada pelo motor do RPG. O trabalho
    // offline continua local para não estourar rate limit.
    if (ctx.eGrupo && pareceRpg(pergunta)) {
      // RAY CITY V13.2: o agente do RPG é um serviço do próprio jogo e não
      // depende do toggle da IA conversacional geral. Assim quem contratou
      // a Rayssa continua podendo falar com a agente mesmo se #rayssagp estiver off.
      const handledByAgent = await tratarRayssaRpgAgent(ctx, pergunta);
      if (handledByAgent) return true;

      // Se o provedor estiver indisponível, ações simples e relatórios ainda
      // funcionam localmente. Nunca fica "mudo".
      if (await tratarGerenteNatural(ctx, pergunta)) return true;

      await ctx.reply(__rmd_wrap(
        "🧠 *Rayssa • RAY CITY*\n\n" +
        "Tive um problema pra acessar minha inteligência agora. Seus contratos e automações continuam rodando normalmente.\n" +
        "Tenta falar comigo de novo em alguns segundos."
      ));
      return true;
    }

    // O restante da conversa continua respeitando os toggles da IA.
    if (!iaLiberada(ctx)) return true;

    // Se o usuário pediu pra ser chamado por outro nome agora, salva já
    // (assim entra no [CONTEXTO ATUAL] da resposta desta própria mensagem).
    const apelidoDito = detectarApelido(pergunta);
    if (apelidoDito) salvarApelido(ctx.autorNumber, apelidoDito);

    // ── Ações de grupo por linguagem natural (abrir/fechar/link) ──
    // Só faz sentido dentro de grupo; roda ANTES da IA de texto pra não
    // depender dela pra executar uma ação real do WhatsApp.
    if (ctx.eGrupo) {
      const acaoGrupo = detectarAcaoGrupo(pergunta);
      if (acaoGrupo) return tratarAcaoGrupo(ctx, acaoGrupo);

    }

    const { tipo, payload } = detectarIntencao(pergunta);
    const scope = ctx.eGrupo ? ctx.jid : "pv";

    await ctx.react("⏳");

    // ── Geração de imagem ──────────────────────────────────
    if (tipo === "imagem") {
      const url = await gerarImagemGPT(payload);
      await ctx.conn.sendMessage(ctx.jid, {
        image:   { url },
        caption: "🎨 Prontinho!",
      }, { quoted: ctx.msg });
      await ctx.react("✅");
      return true;
    }

    // ── Geração de música ──────────────────────────────────
    if (tipo === "musica") {
      await ctx.reply(__rmd_wrap("🎵 Compondo sua música, pode demorar um pouquinho..."));
      const { mp3Url, mp4Url } = await gerarMusica(payload);
      if (mp3Url) {
        await ctx.conn.sendMessage(ctx.jid, {
          audio:    { url: mp3Url },
          mimetype: "audio/mpeg",
        }, { quoted: ctx.msg });
      }
      if (mp4Url) {
        await ctx.conn.sendMessage(ctx.jid, {
          video:   { url: mp4Url },
          caption: "🎶 Música gerada!",
        }, { quoted: ctx.msg });
      }
      await ctx.react("✅");
      return true;
    }

    // ── Leitura de PDF (link .pdf na mensagem) ─────────────
    if (tipo === "pdf") {
      await ctx.reply(__rmd_wrap("📄 Lendo o documento, aguarde..."));
      const texto = await lerPdf(payload);
      await enviarTextoAIRich(ctx, String(texto));
      await ctx.react("✅");
      return true;
    }

    // ── Chat normal ─────────────────────────────────────────
    const prompt = montarPrompt(ctx, pergunta);
    const texto = await chamarTexto(prompt);

    if (!texto) {
      await ctx.react("❌");
      await ctx.reply(__rmd_wrap("Não consegui pensar numa resposta agora, tenta de novo daqui a pouco."));
      return true;
    }

    if (respostaEhLimiteAtingido(texto)) {
      await ctx.react("⏳");
      await ctx.reply(__rmd_wrap("A IA bateu no limite de uso gratuito dela agora (é a API externa, não tem nada a ver com o VIP do bot). Tenta de novo daqui a pouco."));
      return true;
    }

    const resposta = formatarRespostaIA(String(texto));

    // Memória: aprende o estilo do usuário e guarda o turno da conversa
    // (histórico individual, usado em PV) + log geral do grupo (usado
    // como contexto compartilhado por todo mundo em grupo). Guarda a
    // versão já formatada pro WhatsApp (sem tag de linguagem, tabela
    // virou monospace) — é só pra leitura de histórico, não pro envio.
    try {
      aprenderEstilo(ctx.autorNumber, pergunta, ctx.user?.name);
      addMensagem(ctx.autorNumber, scope, "user", pergunta);
      addMensagem(ctx.autorNumber, scope, "assistant", resposta);
      if (ctx.eGrupo) {
        addMensagemGrupo(scope, "rayssa", "Rayssa", resposta, "assistant");
      }
    } catch (e) {
      logger.warn?.(`[IA_CHAT] Falha ao salvar memória: ${e.message}`);
    }

    // Envio: usa o texto CRU (preserva linguagem do código e a tabela
    // markdown original) — a segmentação/AIRich cuida da formatação rica.
    // Se a IA marcou alguém (@numero) na resposta, envia com `mentions`
    // de verdade pra aparecer a marcação certinha no WhatsApp (nome +
    // notificação), não só o número cru como texto.
    const mentionsResposta = extrairMentionsResposta(texto, ctx);
    if (mentionsResposta.length) {
      await ctx.conn.sendMessage(ctx.jid, {
        text: formatarRespostaIA(String(texto)),
        mentions: mentionsResposta,
      }, { quoted: ctx.msg });
    } else {
      await enviarTextoAIRich(ctx, String(texto));
    }
    await ctx.react("✅");
    return true;
  } catch (e) {
    logger.error?.(`[IA_CHAT] ${e?.message || e}`);
    try {
      await ctx.react("❌");
      await ctx.reply(__rmd_wrap(`Deu erro aqui pra processar seu pedido. ${(e?.message || "").toString().slice(0, 120)}`));
    } catch {}
    return true; // já tentamos tratar — não deixa cair pro resto do pipeline
  }
}

export { responderMencaoBot };
