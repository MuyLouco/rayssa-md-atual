import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { dirname as __pathDirname } from "node:path";
const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = __pathDirname(__filename);
import { wrapReply as __rmd_wrap } from "../../nucleo/ui_visual.js";
import fs from "node:fs";
import path from "node:path";
import { downloadContentFromMessage } from "../../lib/baileys.js";
import { logger } from "../../ferramentas/logger.js";
import { banMembro, promoverMembro } from "../../ferramentas/grupo.js";
import { getGroupConfig, setGroupConfig } from "../../banco/db.js";


// ════════════════════════════════════════════════════════════════════════════ \\
//   RAYSSA MD — comandos/dono/gitdeploy.js                                 \\
//                                                                              \\
//   🚀 SISTEMA DE DEPLOY POR DOCUMENTO                                        \\
//                                                                              \\
//   Uso: marque um documento .js e use !gitdeploy                             \\
//        O bot vai:                                                            \\
//          1. Receber o arquivo enviado no WhatsApp                           \\
//          2. Detectar qual arquivo do bot ele deve substituir                \\
//          3. IA adapta o código pro estilo correto da Rayssa MD            \\
//          4. Análise de segurança (syntax + IA reviewer)                    \\
//          5. Se aprovado → substitui o arquivo e recarrega                  \\
//          6. Se reprovado → avisa o erro e como resolver                    \\
//                                                                              \\
//   Flags: !gitdeploy          → adapta + valida + sobe                       \\
//          !gitdeploy --bruto  → pula a adaptação, sobe direto               \\
//   Alias: !deploy !update !updatedoc !gitup                                  \\
// ════════════════════════════════════════════════════════════════════════════ \\






const BOT_DIR = path.join(__dirname, "../..");

// ─── Extrai o documentMessage de qualquer wrapper ┣━━━━━━━━━━━━━━
function extrairDocMsg(msgContent) {
  if (!msgContent) return null;
  return (
    msgContent.documentMessage ||
    msgContent.documentWithCaptionMessage?.message?.documentMessage ||
    null
  );
}

// ─── Baixa o documento da mensagem (direta ou citada) ┣━━━━━━━━━━━━━━
async function baixarDocumento(ctx) {
  const { msg, temCitacao, quotedMsg, eDocumento, quotedType } = ctx;

  let docMsg = null;

  if (eDocumento) {
    docMsg = extrairDocMsg(msg.message);
  }
  if (!docMsg && temCitacao && quotedType === "documento") {
    docMsg = extrairDocMsg(quotedMsg);
  }

  if (!docMsg) return null;

  try {
    const stream = await downloadContentFromMessage(docMsg, "document");
    const chunks = [];
    for await (const c of stream) chunks.push(c);
    const buffer = Buffer.concat(chunks);
    if (!buffer.length) return null;
    return { buffer, fileName: docMsg.fileName || "arquivo.js", mimetype: docMsg.mimetype || "" };
  } catch (e) {
    logger.error(`[GITDEPLOY] Erro ao baixar documento: ${e.message}`);
    return null;
  }
}

// ─── Detecta o caminho do arquivo original no bot ┣━━━━━━━━━━━━━━
function detectarArquivoOriginal(fileName) {
  const nome = path.basename(fileName).toLowerCase();
  function buscar(base, prof = 0) {
    if (prof > 8) return null;
    let entries;
    try { entries = fs.readdirSync(base, { withFileTypes: true }); } catch { return null; }
    for (const e of entries) {
      if (e.isFile() && e.name.toLowerCase() === nome) return path.join(base, e.name);
    }
    for (const e of entries) {
      if (e.isDirectory() && e.name !== "node_modules" && !e.name.startsWith(".")) {
        const found = buscar(path.join(base, e.name), prof + 1);
        if (found) return found;
      }
    }
    return null;
  }
  return buscar(BOT_DIR);
}

// ─── IA removida ┣━━━━━━━━━━━━━━
function getIAClient() { return null; }

// ─── Chama IA com retry em provedores ┣━━━━━━━━━━━━━━
async function chamarIA(system, user, maxTokens = 8000) {
  const ia = getIAClient();
  if (!ia) return null;

  const { getProvider, getModel, pickKey, markKeyOk, markKeyFail, PROVIDERS, statsProvider } = ia;

  const preferido = getProvider();
  const todos = Object.keys(PROVIDERS);
  const fila = [];
  if (statsProvider(preferido).avail > 0) fila.push(preferido);
  for (const p of todos) {
    if (p !== preferido && statsProvider(p).avail > 0) fila.push(p);
  }
  if (!fila.length) return null;

  for (const provider of fila) {
    const model = getModel(provider);
    const k = pickKey(provider);
    if (!k) continue;

    try {
      let texto = null;

      if (provider === "gemini") {
        const r = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${k.api_key}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              contents: [{ role: "user", parts: [{ text: user }] }],
              systemInstruction: { parts: [{ text: system }] },
              generationConfig: { temperature: 0.2, maxOutputTokens: maxTokens },
            }),
          }
        );
        if (!r.ok) throw new Error(`gemini ${r.status}`);
        const j = await r.json();
        texto = j?.candidates?.[0]?.content?.parts?.map(p => p.text).join("").trim();

      } else if (["groq","openrouter","together","deepseek","xai","openai","mistral"].includes(provider)) {
        const bases = {
          groq: "https://api.groq.com/openai/v1", openrouter: "https://openrouter.ai/api/v1",
          together: "https://api.together.xyz/v1", deepseek: "https://api.deepseek.com/v1",
          xai: "https://api.x.ai/v1", openai: "https://api.openai.com/v1",
          mistral: "https://api.mistral.ai/v1",
        };
        const r = await fetch(`${bases[provider]}/chat/completions`, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: `Bearer ${k.api_key}` },
          body: JSON.stringify({
            model, temperature: 0.2, max_tokens: maxTokens,
            messages: [{ role: "system", content: system }, { role: "user", content: user }],
          }),
        });
        if (!r.ok) throw new Error(`${provider} ${r.status}`);
        const j = await r.json();
        texto = j?.choices?.[0]?.message?.content?.trim();

      } else if (provider === "anthropic") {
        const r = await fetch("https://api.anthropic.com/v1/messages", {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-api-key": k.api_key, "anthropic-version": "2023-06-01" },
          body: JSON.stringify({
            model, system, max_tokens: maxTokens, temperature: 0.2,
            messages: [{ role: "user", content: user }],
          }),
        });
        if (!r.ok) throw new Error(`anthropic ${r.status}`);
        const j = await r.json();
        texto = j?.content?.[0]?.text?.trim();
      }

      if (texto) { markKeyOk(k.id); return texto; }
      throw new Error("resposta vazia");

    } catch (e) {
      markKeyFail(k.id, e.status === 429 ? 60_000 : 30_000);
      logger.warn(`[GITDEPLOY-IA:${provider}] ${e.message}`);
    }
  }
  return null;
}

// ─── PASSO 1: Adapta o código pro estilo Rayssa MD ┣━━━━━━━━━━━━━━
async function adaptarComIA(nomeArquivo, conteudoOriginalBot, conteudoEnviado) {
  const system = `Você é um desenvolvedor especialista do RAYSSA MD, um WhatsApp bot em Node.js usando @systemzero/baileys.

Sua tarefa: receber um arquivo JavaScript e reescrevê-lo/adaptá-lo para o padrão exato da Rayssa MD.

══ PADRÕES OBRIGATÓRIOS ══

1. ESTRUTURA DO MÓDULO DE COMANDO:
\`\`\`js
export default {
  nome: "nomecomando",
  aliases: ["alias1", "alias2"],
  desc: "Descrição do comando.",
  soGrupo: false,          // true se só funciona em grupo
  precisaBotAdmin: false,  // true se bot precisa ser admin
  executar: async (ctx) => {
    // lógica aqui
  },
};
\`\`\`

2. OBJETO ctx — PROPRIEDADES DISPONÍVEIS:
- ctx.conn          → conexão Baileys
- ctx.msg           → mensagem raw
- ctx.from / ctx.jid → JID do chat
- ctx.autorNumber   → número do autor (ex: "5511999999999")
- ctx.autorJid      → JID do autor
- ctx.autorNome     → nome do autor
- ctx.texto         → texto da mensagem
- ctx.args          → array de argumentos após o comando
- ctx.prefixo       → prefixo do bot (ex: "!")
- ctx.eDono         → boolean: é dono do bot
- ctx.eAdminBot     → boolean: é admin do bot
- ctx.eAdminGrupo   → boolean: é admin do grupo
- ctx.eBotAdmin     → boolean: o bot é admin do grupo
- ctx.eGrupo        → boolean: é grupo
- ctx.eCanal        → boolean: é canal
- ctx.temCitacao    → boolean: citou mensagem
- ctx.quotedMsg     → objeto da mensagem citada
- ctx.quotedType    → tipo da msg citada ("texto","imagem","audio","documento",...)
- ctx.quotedText    → texto da msg citada
- ctx.quotedNumber  → número de quem foi citado
- ctx.quotedNome    → nome de quem foi citado
- ctx.mentionedJids → array de JIDs mencionados com @
- ctx.groupMeta     → metadados do grupo
- ctx.nomeGrupo     → nome do grupo
- ctx.eFoto / ctx.eVideo / ctx.eAudio / ctx.eDocumento / ctx.eFigurinha → boolean tipo mídia
- ctx.user          → dados do usuário no banco

3. MÉTODOS DE ctx:
- ctx.reply(__rmd_wrap(texto))               → responde a mensagem citando
- ctx.replyMention(texto, jids)  → responde com menção
- ctx.react(emoji)               → reage à mensagem
- ctx.getAlvo(ctx.args)          → resolve alvo (menção/citação/número digitado)
                                    retorna: { numero, jid, nome, tag, mention }

4. IMPORTS PERMITIDOS (use somente os que precisar):
\`\`\`js




\`\`\`
— NUNCA use require com caminho absoluto
— Ajuste o caminho relativo conforme a pasta do arquivo (src/comandos/dono/ usa "../../", src/comandos/geral/info/ usa "../../../", etc.)

5. ESTILO VISUAL (mensagens no WhatsApp):
— Use box drawing: ╭ ├› ╰ ┠ ╔ ║ ╚ ─ │
— Emojis relevantes (🩷 é o emoji padrão do bot para respostas genéricas)
— Não use markdown pesado desnecessário
— Exemplo de bloco bonito:
\`\`\`
╭── 🩷 *TÍTULO* ┣━━━━━━━━━━━━━━╮
├› Conteúdo aqui
├› Mais conteúdo
╰┣━━━━━━━━━━━━━━╯
\`\`\`

6. REGRAS DE ADAPTAÇÃO:
— Preserve 100% da lógica e funcionalidades do arquivo original
— Apenas adapte imports, estrutura de exportação, e style de envio de mensagens
— Substitua conn.sendMessage() solto por ctx.reply() ou ctx.conn.sendMessage() quando necessário
— Se o arquivo NÃO é um comando (é um sistema/filtro/helper), mantenha o formato de module.exports original mas adapte imports e estilo
— NÃO invente funcionalidades que não existiam
— NÃO remova funcionalidades que existiam
— Se algo for impossível de adaptar com segurança, deixe como está

RESPOSTA: retorne APENAS o código JavaScript adaptado, sem markdown, sem explicações, sem blocos de código. Apenas o código puro.`;

  const user = [
    `ARQUIVO A ADAPTAR: ${nomeArquivo}`,
    "",
    conteudoOriginalBot
      ? `=== ARQUIVO ORIGINAL DO BOT (referência de estilo e estrutura) ===\n${conteudoOriginalBot.slice(0, 2000)}${conteudoOriginalBot.length > 2000 ? "\n... (truncado)" : ""}`
      : "(arquivo novo — não existe versão anterior no bot)",
    "",
    `=== ARQUIVO ENVIADO (a ser adaptado) ===`,
    conteudoEnviado,
  ].join("\n");

  try {
    const resultado = await chamarIA(system, user, 8000);
    if (!resultado) return null;
    // Remove possível bloco de código markdown que a IA possa ter colocado mesmo instruída
    return resultado
      .replace(/^```(?:javascript|js)?\n?/i, "")
      .replace(/\n?```$/i, "")
      .trim();
  } catch (e) {
    logger.error(`[GITDEPLOY-ADAPT] ${e.message}`);
    return null;
  }
}

// ─── PASSO 2: Valida o código adaptado via IA ┣━━━━━━━━━━━━━━
async function validarComIA(nomeArquivo, conteudoAdaptado, conteudoOriginalBot) {
  const system = [
    "Você é um analisador de código Node.js especialista em WhatsApp bots com Baileys.",
    "",
    "Sua ÚNICA função: verificar se o arquivo adaptado está correto e pode ser implantado.",
    "",
    "VERIFIQUE:",
    "• Erros de sintaxe reais (chaves/parênteses desbalanceados, strings não fechadas)",
    "• export default ou exports compatíveis com ESM",
    "• Requires com caminho claramente errado",
    "• Estrutura compatível com o original",
    "",
    "NÃO REJEITE por: estilo, lógica diferente, comentários ausentes, funcionalidades extras.",
    "",
    'RESPONDA APENAS em JSON (sem markdown): {"aprovado":true/false,"erros":[],"avisos":[],"resumo":"...","comoResolver":"..."}',
  ].join("\n");

  const user = [
    `ARQUIVO: ${nomeArquivo}`,
    "",
    "=== CÓDIGO ADAPTADO ===",
    conteudoAdaptado,
    "",
    "=== ORIGINAL DO BOT (referência) ===",
    conteudoOriginalBot
      ? conteudoOriginalBot.slice(0, 1500) + (conteudoOriginalBot.length > 1500 ? "\n...(truncado)" : "")
      : "(arquivo novo)",
  ].join("\n");

  try {
    const texto = await chamarIA(system, user, 1000);
    if (!texto) return null;
    const jsonStr = texto.replace(/^```(?:json)?\n?/i, "").replace(/\n?```$/i, "").trim();
    return JSON.parse(jsonStr);
  } catch (e) {
    logger.error(`[GITDEPLOY-VALID] ${e.message}`);
    return null;
  }
}

// ─── Análise de sintaxe local ┣━━━━━━━━━━━━━━
function analiseSintaxeLocal(conteudo, fileName) {
  const erros = [];
  let curly = 0, paren = 0, bracket = 0;
  let inStr = null, escape = false;
  for (let i = 0; i < conteudo.length; i++) {
    const c = conteudo[i];
    if (escape) { escape = false; continue; }
    if (c === "\\") { escape = true; continue; }
    if (inStr) { if (c === inStr) inStr = null; continue; }
    if (c === '"' || c === "'" || c === "`") { inStr = c; continue; }
    if (c === "{") curly++;
    else if (c === "}") curly--;
    else if (c === "(") paren++;
    else if (c === ")") paren--;
    else if (c === "[") bracket++;
    else if (c === "]") bracket--;
  }
  if (curly   !== 0) erros.push(`Chaves {} desbalanceadas (${curly > 0 ? "+" : ""}${curly})`);
  if (paren   !== 0) erros.push(`Parênteses () desbalanceados (${paren > 0 ? "+" : ""}${paren})`);
  if (bracket !== 0) erros.push(`Colchetes [] desbalanceados (${bracket > 0 ? "+" : ""}${bracket})`);
  if (fileName.endsWith(".js") && !conteudo.includes("export default") && !conteudo.includes("module.exports") && !conteudo.includes("exports.")) {
    erros.push("Nenhuma exportação principal encontrada");
  }
  return erros;
}

// ─── Backup ┣━━━━━━━━━━━━━━
function fazerBackup(filePath) {
  try {
    const dir = path.join(BOT_DIR, "dados", "deploy_backups");
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const ts = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    const dest = path.join(dir, `${path.basename(filePath)}.${ts}.bak`);
    fs.copyFileSync(filePath, dest);
    return dest;
  } catch { return null; }
}

// ─── Formata resultado ┣━━━━━━━━━━━━━━
function formatarResultado(analise, nomeArquivo, backupPath) {
  const sep = "─".repeat(28);
  if (analise.aprovado) {
    const l = [
      `╭${sep}`, `├› ✅ DEPLOY APROVADO`, `┠${sep}`,
      `├› 📄 ${nomeArquivo}`, `├› 🤖 ${analise.resumo}`,
    ];
    if (analise.avisos?.length) {
      l.push(`┠${sep}`, `├› ⚠️ Avisos:`);
      analise.avisos.slice(0, 3).forEach(a => l.push(`├› • ${a}`));
    }
    if (backupPath) l.push(`┠${sep}`, `├› 💾 Backup salvo`);
    l.push(`╰${sep}`);
    return l.join("\n");
  } else {
    const l = [
      `╭${sep}`, `├› ❌ DEPLOY REPROVADO`, `┠${sep}`,
      `├› 📄 ${nomeArquivo}`, `├› 🤖 ${analise.resumo}`, `┠${sep}`, `├› 🚨 Erros:`,
    ];
    (analise.erros || []).slice(0, 5).forEach(e => l.push(`├› ❌ ${e}`));
    if (analise.comoResolver) {
      l.push(`┠${sep}`, `├› 💡 Como resolver:`);
      analise.comoResolver.split("\n").slice(0, 4).forEach(x => l.push(`├› ${x.trim()}`));
    }
    l.push(`╰${sep}`);
    return l.join("\n");
  }
}

// ════════════════════════════════════════════════════════════════════════════
//  MÓDULO PRINCIPAL
// ════════════════════════════════════════════════════════════════════════════

export default {
  nome: "gitdeploy",
  aliases: ["deploy", "updatedoc", "gitup", "update"],
  desc: "Deploy de arquivo com adaptação automática pro estilo Rayssa + validação IA.",

  executar: async (ctx) => {
    if (!ctx.eDono) return ctx.reply(__rmd_wrap("🩷 Apenas o *dono do bot* pode usar o deploy."));

    const modobruto = ctx.texto?.toLowerCase().includes("--bruto");

    // ── 1. Baixar documento ┣━━━━━━━━━━━━━━
    const doc = await baixarDocumento(ctx);
    if (!doc) {
      return ctx.reply(__rmd_wrap(
        "❌ *Nenhum documento encontrado.*\n\n" +
        "💡 Como usar:\n" +
        "   • Envie/cite um arquivo *.js* como documento\n" +
        "   • Use *!gitdeploy* (com adaptação IA)\n" +
        "   • Use *!gitdeploy --bruto* (sem adaptação, sobe direto)"
      ));
    }

    const { buffer, fileName } = doc;

    if (!fileName.endsWith(".js") && !fileName.endsWith(".json") && !fileName.endsWith(".sh")) {
      return ctx.reply(__rmd_wrap(`❌ Tipo não suportado: *${fileName}*\n\nApenas *.js*, *.json* e *.sh* são aceitos.`));
    }

    const conteudoEnviado = buffer.toString("utf8");
    const sep = "─".repeat(28);

    await ctx.reply(__rmd_wrap(`📄 *${fileName}* recebido (${(buffer.length / 1024).toFixed(1)} KB)\n🔍 Localizando arquivo no bot...`));

    // ── 2. Localizar arquivo original ┣━━━━━━━━━━━━━━
    const caminhoOriginal = detectarArquivoOriginal(fileName);
    const conteudoOriginalBot = caminhoOriginal ? fs.readFileSync(caminhoOriginal, "utf8") : null;
    const relativo = caminhoOriginal ? path.relative(BOT_DIR, caminhoOriginal) : null;

    if (caminhoOriginal) {
      await ctx.reply(__rmd_wrap(`✅ Encontrado: *${relativo}*`));
    } else {
      await ctx.reply(__rmd_wrap(`⚠️ *${fileName}* não existe no bot — será criado como novo.`));
    }

    // ── 3. Adaptação via IA (exceto modo --bruto e arquivos não-.js) ──────
    let conteudoFinal = conteudoEnviado;
    let foiAdaptado = false;

    if (!modobruto && fileName.endsWith(".js") && getIAClient()) {
      await ctx.reply(__rmd_wrap(`🧠 *Adaptando* o código pro estilo Rayssa MD...`));

      const adaptado = await adaptarComIA(fileName, conteudoOriginalBot, conteudoEnviado);

      if (adaptado && adaptado.length > 50) {
        conteudoFinal = adaptado;
        foiAdaptado = true;
        await ctx.reply(__rmd_wrap(`✅ Código adaptado! Validando segurança...`));
      } else {
        await ctx.reply(__rmd_wrap(`⚠️ IA não conseguiu adaptar — validando o código original...`));
      }
    } else {
      await ctx.reply(__rmd_wrap(
        modobruto
          ? `⚡ Modo *--bruto* ativado — pulando adaptação...\n🔍 Validando segurança...`
          : `🔍 Validando segurança...`
      ));
    }

    // ── 4. Análise de sintaxe local ┣━━━━━━━━━━━━━━
    const errosLocais = analiseSintaxeLocal(conteudoFinal, fileName);
    if (errosLocais.length) {
      return ctx.reply(__rmd_wrap([
        `╭${sep}`, `├› ❌ ERRO DE SINTAXE`, `┠${sep}`,
        `├› 📄 ${fileName}`, `┠${sep}`, `├› 🚨 Erros:`,
        ...errosLocais.map(e => `├› ❌ ${e}`),
        `┠${sep}`, `├› ⚠️ Deploy cancelado. Corrija e reenvie.`, `╰${sep}`,
      ].join("\n")));
    }

    // ── 5. Validação final via IA ┣━━━━━━━━━━━━━━
    let analise = await validarComIA(fileName, conteudoFinal, conteudoOriginalBot);

    if (!analise) {
      logger.warn("[GITDEPLOY] IA de validação indisponível, usando só análise local");
      analise = {
        aprovado: true, erros: [],
        avisos: ["IA indisponível — aprovado por análise local"],
        resumo: "Aprovado por análise local (IA offline)", comoResolver: "",
      };
    }

    if (!analise.aprovado) {
      return ctx.reply(__rmd_wrap(formatarResultado(analise, fileName, null)));
    }

    // ── 6. Backup + escrita ┣━━━━━━━━━━━━━━
    const destinoFinal = caminhoOriginal || path.join(BOT_DIR, fileName);

    try {
      let backupPath = null;
      if (caminhoOriginal) {
        backupPath = fazerBackup(caminhoOriginal);
      } else {
        const dir = path.dirname(destinoFinal);
        if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      }

      fs.writeFileSync(destinoFinal, conteudoFinal, "utf8");

      // Monta mensagem de resultado com info de adaptação
      const linhasResultado = [
        `╭${sep}`,
        `├› ✅ DEPLOY CONCLUÍDO`,
        `┠${sep}`,
        `├› 📄 ${relativo || fileName}`,
        `├› 🤖 ${analise.resumo}`,
        `┠${sep}`,
        `├› 🧠 Adaptação IA: ${foiAdaptado ? "✅ aplicada" : "⏭️ pulada"}`,
        `├› 💾 Backup: ${backupPath ? "✅ salvo" : "—"}`,
      ];
      if (analise.avisos?.length) {
        linhasResultado.push(`┠${sep}`, `├› ⚠️ Avisos:`);
        analise.avisos.slice(0, 3).forEach(a => linhasResultado.push(`├› • ${a}`));
      }
      linhasResultado.push(`╰${sep}`);
      await ctx.reply(__rmd_wrap(linhasResultado.join("\n")));

      // ── 7. Hot-reload ┣━━━━━━━━━━━━━━
      if (fileName.endsWith(".js")) {
        try {
          delete require.cache[destinoFinal];
          Object.keys(require.cache).forEach(k => {
            if (require.cache[k]?.children?.some(c => c.filename === destinoFinal)) {
              delete require.cache[k];
            }
          });
          await ctx.reply(__rmd_wrap(
            `♻️ *Hot-reload aplicado!*\n📄 ${relativo || fileName}\n\n` +
            `_Se for um sistema/filtro, pode precisar de !reiniciar para entrar em vigor._`
          ));
        } catch (e) {
          await ctx.reply(__rmd_wrap(`⚠️ Arquivo salvo mas hot-reload falhou: ${e.message}\nUse *!reiniciar* para aplicar.`));
        }
      }

    } catch (e) {
      logger.error(`[GITDEPLOY] Erro ao salvar: ${e.message}`);
      return ctx.reply(__rmd_wrap(`❌ Erro ao salvar: *${e.message}*`));
    }
  },
};
