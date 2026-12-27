import { fileURLToPath } from "node:url";
import { dirname as __pathDirname } from "node:path";
const __filename = fileURLToPath(import.meta.url);
const __dirname = __pathDirname(__filename);
import { wrapReply as __rmd_wrap } from "../nucleo/ui_visual.js";
import fs from "node:fs";
import path from "node:path";
import { logger } from "../ferramentas/logger.js";
import { verificarFlood } from "../filtros/flood.js";
import { verificarAntispam, registrarUsoAntispam } from "../sistemas/antispam.js";
import { verificarBanido } from "../filtros/banned.js";
import { prefixosValidos } from "../ferramentas/prefixos.js";
import { avaliarSilencio } from "../sistemas/restricoes.js";
import { checarAvisoAluguel } from "../sistemas/avisoaluguel.js";
import { isVipGrupo } from "../sistemas/vip.js";
import { requerAdmin as cmdRequerAdmin } from "../sistemas/cmd_admin.js";
import { registrarUsuario as rastrearUsuarioCmd } from "../sistemas/cmd_users_tracker.js";
import { pathToFileURL } from "node:url";
import rankCmd from "./geral/atividade/rankcmd.js";


// ════════════════════════════════════════════════════════ \\
//          RAYSSA MD — commands/handler.js               \\
//   Carrega comandos dinamicamente e gerencia execução     \\
//   Middlewares: banido → flood → permissão → executa      \\
//   + Tracking de uso de comandos (rankcmd)                \\
// ════════════════════════════════════════════════════════ \\













const comandos = new Map();

let _registrarUso = null;
function getRegistrarUso() {
  if (!_registrarUso) _registrarUso = rankCmd.registrarUsoCmd || (() => {});
  return _registrarUso;
}

// Carregamento idempotente: index.js chama no boot e bot.js chama por
// garantia na 1ª mensagem. Sem esta trava os comandos eram importados duas
// vezes (dois grafos de módulo, dois timers, uso duplicado no ranking).
let _promessaCarga = null;

async function carregarComandos({ recarregar = false } = {}) {
  if (_promessaCarga && !recarregar) return _promessaCarga;
  _promessaCarga = _carregarComandos(recarregar).catch((e) => {
    _promessaCarga = null; // permite nova tentativa
    throw e;
  });
  return _promessaCarga;
}

async function _carregarComandos(recarregar) {
  comandos.clear();
  _registrarUso = null;
  const pastas = ["geral", "vip", "admin", "dono"];
  // Cache-bust só no recarregamento manual (!recarregar): em boot normal,
  // importar com ?v=timestamp duplicaria todo o grafo de módulos.
  const sufixo = recarregar ? `?v=${Date.now()}` : "";

  for (const pasta of pastas) {
    const rota = path.join(__dirname, pasta);
    if (!fs.existsSync(rota)) continue;

    const arquivosJs = [];
    (function walk(dir) {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (entry.isFile() && entry.name.endsWith(".js")) arquivosJs.push(full);
      }
    })(rota);

    for (const arquivoFull of arquivosJs) {
      const arquivo = path.relative(rota, arquivoFull);
      try {
        const mod = await import(pathToFileURL(arquivoFull).href + sufixo);
        const exp = mod.default ?? mod;
        const lista = Array.isArray(exp) ? exp : [exp];

        for (const cmd of lista) {
          if (!cmd?.nome) continue;

          const obj = { ...cmd, categoria: pasta };
          comandos.set(cmd.nome.toLowerCase(), obj);

          if (Array.isArray(cmd.aliases)) {
            for (const a of cmd.aliases) comandos.set(String(a).toLowerCase(), obj);
          }
        }
      } catch (e) {
        logger.error(`[HANDLER] Falha ao carregar "${arquivo}": ${e.stack || e.message}`);
      }
    }
  }

  logger.success(`${comandos.size} comandos/aliases carregados.`);
}


function levenshtein(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const m = [];
  for (let i = 0; i <= b.length; i++) m[i] = [i];
  for (let j = 0; j <= a.length; j++) m[0][j] = j;
  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      m[i][j] = b.charAt(i - 1) === a.charAt(j - 1)
        ? m[i - 1][j - 1]
        : Math.min(m[i - 1][j - 1] + 1, m[i][j - 1] + 1, m[i - 1][j] + 1);
    }
  }
  return m[b.length][a.length];
}

function sugerirComando(nomeErrado) {
  if (!nomeErrado) return null;
  let melhor = null;
  let menorDist = Infinity;

  for (const nome of comandos.keys()) {
    const d = levenshtein(nomeErrado, nome);
    if (d < menorDist) {
      menorDist = d;
      melhor = nome;
    }
  }

  const limite = Math.max(2, Math.floor(nomeErrado.length / 2));
  if (melhor && menorDist <= limite) return melhor;
  return null;
}

function extrairEntrada(texto, prefixosAceitos) {
  const raw = String(texto || "").trim();
  // Ordena do mais longo pro mais curto pra evitar match parcial (ex: "!!" antes de "!").
  // Cacheia por chave (lista única.sort) — a maioria das mensagens reusa o mesmo set.
  const prefixos = _prefixosOrdenados(prefixosAceitos);

  for (const px of prefixos) {
    if (!px) continue;
    if (raw.startsWith(px)) {
      const corpo = raw.slice(px.length).trim();
      const partes = corpo.split(/\s+/).filter(Boolean);
      // Tenta match com duas palavras primeiro (ex: "grupo f", "grupo a")
      if (partes.length >= 2) {
        const duaspalavras = (partes[0] + " " + partes[1]).toLowerCase();
        if (comandos.has(duaspalavras)) {
          return {
            usouPrefixo: true,
            prefixoUsado: px,
            entradaCmd: duaspalavras,
            args: partes.slice(2),
          };
        }
      }
      return {
        usouPrefixo: true,
        prefixoUsado: px,
        entradaCmd: (partes.shift() || "").toLowerCase(),
        args: partes,
      };
    }
  }

  const partes = raw.split(/\s+/).filter(Boolean);
  const possivel = (partes.shift() || "").toLowerCase();
  return { usouPrefixo: false, prefixoUsado: "", entradaCmd: possivel, args: partes };
}

// Cache por chave (lista única+sort). LRU pequeno: até 64 conjuntos distintos.
const _prefixCache = new Map();
function _prefixosOrdenados(lista) {
  const arr = Array.isArray(lista) ? lista.filter(Boolean) : [];
  if (!arr.length) return [];
  const key = arr.length === 1 ? arr[0] : Array.from(new Set(arr)).sort().join("\u0001");
  let v = _prefixCache.get(key);
  if (v) return v;
  v = Array.from(new Set(arr)).sort((a, b) => b.length - a.length);
  _prefixCache.set(key, v);
  if (_prefixCache.size > 64) _prefixCache.delete(_prefixCache.keys().next().value);
  return v;
}

const CMDS_PV_LOJARAY = new Set([
  // lojaray.js — aliases: lojaray, catalogo, catálogo, store
  "lojaray", "catalogo", "catálogo", "store",
  // alugar.js — aliases: contratar, renovar, planos
  "alugar", "contratar", "renovar", "planos",
  // recarga.js — aliases: recarregar, addcoins, comprarrc, comprarraycoin
  "recarga", "recarregar", "addcoins", "comprarrc", "comprarraycoin",
  // saldo.js — aliases: moedas, coins, carteira, wallet, me_saldo, raycoin, rc
  "saldo", "moedas", "coins", "carteira", "wallet", "me_saldo", "raycoin",
  // teste.js (cortesia) — aliases: gratis, teste, freetrial
  "cortesia", "gratis", "teste", "freetrial",
  // comprarvip.js — aliases: assinarvip, virarvip
  "comprarvip", "assinarvip", "virarvip",
  // comprarvipgp (mesmo arquivo) — aliases: assinarvipgp, viparlivre, comprarvipgrupo
  "comprarvipgp", "assinarvipgp", "viparlivre", "comprarvipgrupo",
  // meubot.js — aliases: meualuguel, minhaassinatura, status_aluguel
  "meubot", "meualuguel", "minhaassinatura", "status_aluguel",
  // transferirsaldo.js — aliases: transferir, enviarsaldo, pagarusuario
  "transferirsaldo", "transferir", "enviarsaldo", "pagarusuario",
  // beneficios.js — aliases: beneficio, porquecontratar, motivos, benefits
  "beneficios", "beneficio", "porquecontratar", "motivos", "benefits",
  // beneficiosvip.js — aliases: benefvip, vipbeneficios, benvip
  "beneficiosvip", "benefvip", "vipbeneficios", "benvip",
]);

async function executarComando(ctx) {
  const { texto, prefixo } = ctx;
  if (!texto) return;

  const aceitos = prefixosValidos(ctx);
  const entrada = extrairEntrada(texto, aceitos);
  let nomeCmd = entrada.entradaCmd;
  let args = entrada.args;
  let usouPrefixo = entrada.usouPrefixo;

  if (!usouPrefixo) {
    const cmdSemPrefixo = comandos.get(nomeCmd);
    if (!cmdSemPrefixo || !cmdSemPrefixo.semPrefixo) return;
  }

  // ── Restrições silenciosas (botoff / soadm / bloqueios) ──
  // Avaliação ANTES da resolução do comando (caso comando inexistente,
  // ainda assim respeitamos botoff/soadm — sem responder nada).
  {
    const r = avaliarSilencio(ctx, { tipo: "cmd", cmdNome: nomeCmd });
    if (r.ignorar) return;
  }

  const cmd = comandos.get(nomeCmd);

  // ── PV ┣━━━━━━━━━━━━━━
  // Dono usa tudo no PV.
  // VIP individual (ePremium por usuário, não por grupo) pode usar qualquer cmd no PV.
  // Usuários comuns: apenas cmds da Loja Ray.
  if (!ctx.eGrupo && !ctx.eCanal && !ctx.eDono) {
    // VIP de usuário individual pode usar no PV (soGrupo bloqueia depois)
    const eVipIndividual = ctx.ePremium;
    if (!eVipIndividual) {
      if (!cmd || !CMDS_PV_LOJARAY.has(nomeCmd)) return;
    }
  }

  if (!cmd) {
    if (!usouPrefixo) return;

    const sugestao = sugerirComando(nomeCmd);
    const linhaErro = nomeCmd
      ? `❌ Não encontrei o comando \`${entrada.prefixoUsado}${nomeCmd}\`.`
      : `💡 Use \`${entrada.prefixoUsado || prefixo}menu\` para ver os comandos disponíveis.`;
    const texto = sugestao
      ? `${linhaErro}\n\nTalvez você quis dizer: \`${prefixo}${sugestao}\``
      : linhaErro;

    await ctx.reply(__rmd_wrap(texto)).catch(() => {});
    return;
  }

  ctx.args        = args;
  ctx.comandoNome = nomeCmd;
  ctx.prefixoUsado = entrada.prefixoUsado || prefixo;

  try {
    if (verificarBanido(ctx)) return;
    if (verificarFlood(ctx)) return;
    if (verificarAntispam(ctx)) return;

    // ── Sistema de aluguel: grupo sem plano ativo ┣━━━━━━━━━━━━━━
    // Dono é isento; comandos de aluguel são isentos.
    if (await checarAvisoAluguel(ctx, nomeCmd)) return;

    if (cmd.categoria === "dono" && !ctx.eDono) {
      return ctx.reply(__rmd_wrap("👑 Este comando é exclusivo do meu dono."));
    }

    if (cmd.categoria === "admin" && !ctx.eAdminBot && !ctx.eAdminGrupo && !ctx.eDono) {
      return ctx.reply(__rmd_wrap("🛡️ Este comando é exclusivo para administradores."));
    }

    if (cmd.categoria === "vip" && !ctx.ePremium && !ctx.eDono) {
      // Aceita também VIP de GRUPO: se o grupo onde a msg veio é VIP,
      // qualquer membro do grupo pode usar comandos VIP.
      const grupoEhVip = ctx.eGrupo && isVipGrupo(ctx.jid);
      if (!grupoEhVip) {
        return ctx.reply(__rmd_wrap("🩷 Este comando é exclusivo para usuários *💎 VIP*. Use `"+ctx.prefixo+"lojaray` para adquirir."));
      }
    }

    if (cmd.soGrupo && !ctx.eGrupo && !ctx.eCanal) {
      return ctx.reply(__rmd_wrap("⚠️ Este comando só pode ser usado em grupos."));
    }

    if ((cmd.soPrivado || cmd.soPV) && ctx.eGrupo) {
      return ctx.reply(__rmd_wrap("🩷 Este comando só funciona no *privado*."));
    }

    if (cmd.precisaBotAdmin && !ctx.eBotAdmin) {
      return ctx.reply(__rmd_wrap("⚠️ Preciso ser *administradora do grupo* para executar este comando."));
    }

    if (cmd.premium && !ctx.ePremium) {
      return ctx.reply(__rmd_wrap("🩷 Este comando é exclusivo para usuários *💎 Premium*."));
    }

    // ── Restrição cmdadm/cmdadmg: certos cmds só podem ser usados por admins ──
    if (!ctx.eDono && !ctx.eAdminBot) {
      if (cmdRequerAdmin(cmd.nome, ctx.jid)) {
        const podeAdm = ctx.eAdminGrupo;
        if (!podeAdm) {
          return ctx.reply(__rmd_wrap("🩷 Este comando foi restrito pelo *dono* — apenas *administradores* podem usar."));
        }
      }
    }

    logger.cmd(nomeCmd, ctx.autorNumber, ctx.autorNome);
    getRegistrarUso()(cmd.nome);
    try { rastrearUsuarioCmd(ctx.autorJid || ctx.autorNumber); } catch {}
    registrarUsoAntispam(ctx);
    await cmd.executar(ctx);

  } catch (e) {
    logger.error(`[HANDLER] Erro em ${nomeCmd}: ${e.stack || e.message}`);
    ctx.reply(__rmd_wrap("❌ Não foi possível executar este comando. Tente novamente.")).catch(() => {});
  }
}

export { carregarComandos, executarComando, comandos };
