import { wrapReply as __rmd_wrap } from "../nucleo/ui_visual.js";
import https from "node:https";
import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { logger } from "../ferramentas/logger.js";
import { getPlanosAluguel, getConfigAluguel, CHAVES_CONFIG_ALUGUEL } from "./aluguel.js";
import { botoesAtivos, enviarBotoes, btn } from "../ajudantes/botoes.js";
import { isAlugado } from "./aluguel.js";
import { podeCortesia } from "./aluguel.js";
import { addAluguel } from "./aluguel.js";
import { addCortesia, isCortesia, markCortesiaUsada } from "./aluguel.js";
import { delAluguel, listarPlanosDoUsuario, cancelarTodosPlanosUsuario, getAluguel, formatarTempo } from "./aluguel.js";
import * as b from "../ajudantes/botoes.js";
import * as tokenSistema from "./token_sistema.js";
import { getConfig as getDbConfig } from "../banco/db.js";
import { USING_EXTERNAL_DATA_ROOT, dataDir, legacyProjectPath } from "../config/dataPaths.js";


// ════════════════════════════════════════════════════════ \\
//   RAYSSA MD — sistemas/pagamento.js                   \\
//   Fluxo PV: 1ª msg → boas-vindas → !alugar → planos →   \\
//              PIX (imagem + botão copiar/cancelar) →      \\
//              link → ativa                                \\
//   Cortesia: 1 por usuário, re-autorizável pelo dono     \\
//   Regra:    1 plano ativo por grupo                      \\
// ════════════════════════════════════════════════════════ \\










// ── Número de suporte ┣━━━━━━━━━━━━━━
const SUPORTE_NUM = String(process.env.SUPORTE_NUM || "559991412263").replace(/\D/g, "");

// ── URL do site (ativação automática) ┣━━━━━━━━━━━━━━
const SITE_URL = String(process.env.SITE_URL || "").trim();

// ── Sistema de Token (site → bot) ┣━━━━━━━━━━━━━━
function getTokenSistema() { return tokenSistema }


// ── SQLite ┣━━━━━━━━━━━━━━
const DATA_DIR = dataDir("database");
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
const DB_PATH = path.join(DATA_DIR, "pagamento.db");
if (USING_EXTERNAL_DATA_ROOT && !fs.existsSync(DB_PATH)) {
  const antigo = legacyProjectPath("database", "pagamento.db");
  if (fs.existsSync(antigo)) fs.copyFileSync(antigo, DB_PATH);
}
const db = new Database(DB_PATH);
db.pragma("journal_mode = WAL");
db.exec(`
  CREATE TABLE IF NOT EXISTS pag_alugueis (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    user_jid    TEXT NOT NULL,
    grupo_jid   TEXT,
    plano_id    INTEGER NOT NULL,
    dias        INTEGER NOT NULL,
    valor       REAL NOT NULL,
    payment_id  TEXT,
    status      TEXT NOT NULL DEFAULT 'pendente',
    criado_em   INTEGER NOT NULL,
    ativado_em  INTEGER,
    expira_em   INTEGER,
    aviso_3d    INTEGER NOT NULL DEFAULT 0,
    aviso_1d    INTEGER NOT NULL DEFAULT 0,
    aviso_0d    INTEGER NOT NULL DEFAULT 0,
    aviso_10m   INTEGER NOT NULL DEFAULT 0,
    aviso_3m    INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS pag_sessoes (
    user_jid         TEXT PRIMARY KEY,
    etapa            TEXT NOT NULL,
    plano_id         INTEGER,
    payment_id       TEXT,
    dados            TEXT,
    iniciado_em      INTEGER NOT NULL,
    expira_pix       INTEGER,
    bloqueio_avisado INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS pag_aprovados (
    payment_id  TEXT PRIMARY KEY,
    aprovado_em INTEGER NOT NULL
  );
`);

// Migração: garante colunas aviso_10m e aviso_3m (bancos antigos)
for (const col of ["aviso_10m", "aviso_3m"]) {
  try { db.exec(`ALTER TABLE pag_alugueis ADD COLUMN ${col} INTEGER NOT NULL DEFAULT 0`); } catch {}
}

// ── Mercado Pago ┣━━━━━━━━━━━━━━
function carregarMP() {
  const candidatos = [
    path.join(process.cwd(), "mercado pago.json"),
    path.join(process.cwd(), "mercadopago.json"),
  ];
  for (const p of candidatos) {
    try { if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, "utf8")); } catch {}
  }
  return {
    token: process.env.MP_TOKEN || "",
    email: process.env.MP_EMAIL || "bot@bot.com",
    cpf:   process.env.MP_CPF   || "00000000000",
  };
}
const MP = carregarMP();
const PIX_EXPIRA_MIN = 6;

function mpRequest(opts, body = null) {
  return new Promise((resolve) => {
    const r = https.request(opts, (res) => {
      let d = "";
      res.on("data", (c) => d += c);
      res.on("end", () => {
        try { resolve({ status: res.statusCode, body: JSON.parse(d) }); }
        catch { resolve({ status: res.statusCode, body: d }); }
      });
    });
    r.on("error", (e) => resolve({ status: 0, body: { error: e.message } }));
    r.setTimeout(15000, () => { r.destroy(); resolve({ status: 0, body: { error: "timeout" } }); });
    if (body) r.write(JSON.stringify(body));
    r.end();
  });
}

async function mpCriarPix(valor, descricao) {
  if (!MP.token) { logger.error("[PAG] Token MP ausente"); return null; }
  const exp = new Date(Date.now() + PIX_EXPIRA_MIN * 60_000);
  const pad = (n) => String(n).padStart(2, "0");
  const brOffset = -3 * 60;
  const localMs  = exp.getTime() + brOffset * 60_000;
  const local    = new Date(localMs);
  const tzExp = `${local.getUTCFullYear()}-${pad(local.getUTCMonth()+1)}-${pad(local.getUTCDate())}` +
                `T${pad(local.getUTCHours())}:${pad(local.getUTCMinutes())}:${pad(local.getUTCSeconds())}.000-03:00`;

  const resp = await mpRequest({
    method: "POST", hostname: "api.mercadopago.com", path: "/v1/payments",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${MP.token}`,
      "X-Idempotency-Key": `rayssa-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    },
  }, {
    transaction_amount: parseFloat(Number(valor).toFixed(2)),
    description: descricao || "Rayssa MD",
    payment_method_id: "pix",
    payer: {
      email: MP.email,
      identification: { type: "CPF", number: String(MP.cpf || "00000000000").replace(/\D/g, "") },
    },
    date_of_expiration: tzExp,
  });

  const p = resp.body;
  if (p && p.id) {
    return {
      payment_id:     String(p.id),
      copy_paste:     p.point_of_interaction?.transaction_data?.qr_code || "",
      qr_base64:      p.point_of_interaction?.transaction_data?.qr_code_base64 || "",
      valor:          Number(valor),
      expira_em:      Date.now() + PIX_EXPIRA_MIN * 60_000,
    };
  }
  logger.error(`[PAG] Falha PIX: ${JSON.stringify(p).slice(0, 300)}`);
  return null;
}

async function mpVerificar(payment_id) {
  if (!MP.token) return "error";
  const resp = await mpRequest({
    method: "GET", hostname: "api.mercadopago.com",
    path: `/v1/payments/${payment_id}`,
    headers: { "Authorization": `Bearer ${MP.token}` },
  });
  return resp.body?.status || "error";
}

// ── Sessões ┣━━━━━━━━━━━━━━
const Q = {
  getSessao:  db.prepare("SELECT * FROM pag_sessoes WHERE user_jid=?"),
  setSessao:  db.prepare(`INSERT OR REPLACE INTO pag_sessoes
    (user_jid,etapa,plano_id,payment_id,dados,iniciado_em,expira_pix,bloqueio_avisado)
    VALUES (?,?,?,?,?,?,?,?)`),
  delSessao:  db.prepare("DELETE FROM pag_sessoes WHERE user_jid=?"),
  getAlug:    db.prepare("SELECT * FROM pag_alugueis WHERE id=?"),
  getAlugUser: db.prepare("SELECT * FROM pag_alugueis WHERE user_jid=? AND status='ativo' ORDER BY id DESC LIMIT 1"),
  getAlugGrupo: db.prepare("SELECT * FROM pag_alugueis WHERE grupo_jid=? AND status='ativo' LIMIT 1"),
  criarAlug:  db.prepare(`INSERT INTO pag_alugueis (user_jid,plano_id,dias,valor,status,criado_em) VALUES (?,?,?,?,'pendente',?)`),
  vincPay:    db.prepare("UPDATE pag_alugueis SET payment_id=? WHERE id=?"),
  ativar:     db.prepare(`UPDATE pag_alugueis SET status='ativo',grupo_jid=?,ativado_em=?,expira_em=? WHERE id=?`),
  cancelar:   db.prepare(`UPDATE pag_alugueis SET status='cancelado' WHERE id=? AND status='pendente'`),
  aprovado:   db.prepare("INSERT OR IGNORE INTO pag_aprovados (payment_id,aprovado_em) VALUES (?,?)"),
  jaAprovado: db.prepare("SELECT 1 FROM pag_aprovados WHERE payment_id=?"),
  ativos:     db.prepare("SELECT * FROM pag_alugueis WHERE status='ativo'"),
  setAviso3d: db.prepare("UPDATE pag_alugueis SET aviso_3d=1 WHERE id=?"),
  setAviso1d: db.prepare("UPDATE pag_alugueis SET aviso_1d=1 WHERE id=?"),
  setAviso0d: db.prepare("UPDATE pag_alugueis SET aviso_0d=1 WHERE id=?"),
  setAviso10m: db.prepare("UPDATE pag_alugueis SET aviso_10m=1 WHERE id=?"),
  setAviso3m:  db.prepare("UPDATE pag_alugueis SET aviso_3m=1  WHERE id=?"),
  expirar:    db.prepare("UPDATE pag_alugueis SET status='expirado' WHERE id=?"),
  limparSess: db.prepare("DELETE FROM pag_sessoes WHERE etapa='aguardando_pix' AND expira_pix IS NOT NULL AND expira_pix < ?"),
  limparPend: db.prepare("UPDATE pag_alugueis SET status='cancelado' WHERE status='pendente' AND criado_em < ?"),
};

function getSessao(jid) {
  const r = Q.getSessao.get(jid);
  if (!r) return null;
  if (r.etapa === "aguardando_pix" && r.expira_pix && r.expira_pix < Date.now()) {
    Q.delSessao.run(jid);
    return null;
  }
  if (r.etapa === "aguardando_link" && r.iniciado_em && (Date.now() - r.iniciado_em) > 5 * 60_000) {
    Q.delSessao.run(jid);
    return null;
  }
  return r;
}

function setSessao(jid, dados) {
  const atual = Q.getSessao.get(jid) || {};
  const m = { ...atual, ...dados };
  Q.setSessao.run(
    jid,
    m.etapa || "inicio",
    m.plano_id ?? null,
    m.payment_id ?? null,
    m.dados ?? null,
    atual.iniciado_em || Date.now(),
    m.expira_pix ?? null,
    Number(m.bloqueio_avisado ?? 0),
  );
}

function delSessao(jid) { Q.delSessao.run(jid); }

function isAluguelAtivo(grupo_jid) {
  const r = Q.getAlugGrupo.get(grupo_jid);
  return !!(r && r.expira_em > Date.now());
}

// ── Pool polling ┣━━━━━━━━━━━━━━
const _pool = new Map();

// ── Referência da conexão ┣━━━━━━━━━━━━━━
let _conn = null;
function setConn(conn) {
  _conn = conn;
  try { const ts = getTokenSistema(); if (ts?.setConn) ts.setConn(conn); } catch {}
}

// ════════════════════════════════════════════════════════════
//  HELPERS
// ════════════════════════════════════════════════════════════

function fmtData(ts) {
  if (!ts) return "—";
  const d = new Date(ts);
  return `${String(d.getDate()).padStart(2,"0")}/${String(d.getMonth()+1).padStart(2,"0")}/${d.getFullYear()}`;
}

function fmtValor(v) {
  return `R$ ${Number(v).toFixed(2).replace(".", ",")}`;
}

function ehIPhone(ctx) {
  return ctx.dispositivo === "iPhone 🍎"
      || /iphone|ios/i.test(String(ctx.dispositivo || ""));
}

function usaBotoes(ctx) {
  return botoesAtivos() && !ehIPhone(ctx);
}

// ── Verifica se o grupo já tem plano ativo (em ambas as tabelas) ──
function grupoTemPlanoAtivo(grupoJid) {
  // Verifica pag_alugueis
  const pagAlug = Q.getAlugGrupo.get(grupoJid);
  if (pagAlug && pagAlug.expira_em > Date.now()) return true;
  // Verifica aluguel (sistema de horas)
  try {
    
    if (isAlugado(grupoJid)) return true;
  } catch {}
  return false;
}

// ════════════════════════════════════════════════════════════
//  MENSAGEM DE PV (uma única vez por usuário)
// ════════════════════════════════════════════════════════════

async function enviarBoasVindasPV(ctx) {
  const nome = ctx.autorNome || ctx.autorNumber || "você";
  const textoPadrao =
    `╭── 🩷 *RAYSSA MD* ┣━━━━━━━━━━━━━━╮\n` +
    `┃\n` +
    `├› Olá, *${nome}*! 👋\n` +
    `┃\n` +
    `├› Que bom te ver por aqui! 🥰\n` +
    `├› Aqui você pode contratar a\n` +
    `├› *Rayssa MD* pro seu grupo! 🤖\n` +
    `┃\n` +
    `├› 🪙 *Como funciona:*\n` +
    `├› Tudo é pago com *Raycoin (RC)*,\n` +
    `├› nossa moedinha interna.\n` +
    `├› Carregue seu saldo via PIX e\n` +
    `├› use pra alugar, comprar VIP\n` +
    `├› e muito mais! *1 RC = R$ 1,00*\n` +
    `┃\n` +
    `├› 🎁 *Primeira vez? 3 dias grátis!*\n` +
    `├› Toque no botão abaixo ou use *!cortesia*.\n` +
    `┃\n` +
    `├› 🎧 *Suporte:* wa.me/${SUPORTE_NUM}\n` +
    `┃\n` +
    `╰┣━━━━━━━━━━━━━━╯`;
  const texto = getConfigAluguel(CHAVES_CONFIG_ALUGUEL.pvBoasVindas, textoPadrao)
    .replace(/#nome#/gi, nome)
    .replace(/#numero#/gi, ctx.autorNumber || "")
    .replace(/#suporte#/gi, SUPORTE_NUM);
  const rodapePv = getConfigAluguel(CHAVES_CONFIG_ALUGUEL.pvRodape, "🩷 Rayssa MD");
  const botoesPv = getConfigAluguel(CHAVES_CONFIG_ALUGUEL.botoesPv, "on") !== "off";
  const botaoPvAtivo = (nome) => getConfigAluguel(CHAVES_CONFIG_ALUGUEL.botoesPvItens[nome], "on") !== "off";

  // Tenta enviar com lista de opções (botão lista) — fallback texto se falhar
  if (usaBotoes(ctx) && botoesPv) {
    try {
      const secaoPrincipal = {
        title: "𝐎𝐩çõ𝐞𝐬 𝐝𝐢𝐬𝐩𝐨𝐧í𝐯𝐞𝐢𝐬",
        rows: [
          botaoPvAtivo("planos")  ? { title: "📜 Ver todos os planos",   description: "Aluguel, VIP e recarga", id: "!planos" } : null,
          botaoPvAtivo("alugar")  ? { title: "🛒 Alugar o bot",          description: "Para usar no seu grupo", id: "!alugar" } : null,
          botaoPvAtivo("cortesia")? { title: "🎁 Teste grátis (3 dias)", description: "Cortesia da primeira vez", id: "!cortesia" } : null,
          botaoPvAtivo("recarga") ? { title: "🪙 Recarregar RC",         description: "Adicionar saldo via PIX", id: "!recarga" } : null,
          botaoPvAtivo("vip")     ? { title: "💎 Comprar VIP",           description: "Vantagens de usuário",    id: "!comprarvip" } : null,
          botaoPvAtivo("vipgp")   ? { title: "👑 VIP de grupo",          description: "Vantagens para o grupo",  id: "!comprarvipgp" } : null,
          botaoPvAtivo("saldo")   ? { title: "💰 Meu saldo",             description: "Ver seu saldo de RC",     id: "!saldo" } : null,
        ].filter(Boolean),
      };
      if (!secaoPrincipal.rows.length) throw new Error("sem botões pv ativos");
      await enviarBotoes(ctx, {
        body:   texto,
        footer: rodapePv,
        botoes: [
          btn.lista("📋 Ver opções", [secaoPrincipal]),
          btn.url("🎧 Suporte", `https://wa.me/${SUPORTE_NUM}`),
        ],
      });
      return;
    } catch {}
  }
  try { await ctx.reply(__rmd_wrap(texto)); } catch {}
}

// ════════════════════════════════════════════════════════════
//  TELA DE PLANOS — formato completo (aluguel + VIP + recarga)
// ════════════════════════════════════════════════════════════

async function enviarListaPlanos(ctx, extra = {}) {
  // Carrega VIP/saldo via import dinâmico para evitar ciclo
  let PLANOS_VIP = [], PLANOS_VIPGP = [];
  let MOEDA_ABREV = "RC", MOEDA_EMOJI = "🪙";
  try {
    const vipMod = await import("./vip.js");
    PLANOS_VIP   = vipMod.PLANOS_VIP   || [];
    PLANOS_VIPGP = vipMod.PLANOS_VIPGP || [];
  } catch {}
  try {
    const saldoMod = await import("./saldo.js");
    MOEDA_ABREV = saldoMod.MOEDA_ABREV || MOEDA_ABREV;
    MOEDA_EMOJI = saldoMod.MOEDA_EMOJI || MOEDA_EMOJI;
  } catch {}

  const p = ctx.prefixo || "!";
  const planosAluguel = getPlanosAluguel();
  const botoesPlanos = getConfigAluguel(CHAVES_CONFIG_ALUGUEL.botoesPlanos, "on") !== "off";
  const VALORES_RECARGA = [1, 2, 3, 5, 10, 15, 20, 25, 30, 40, 50, 60, 70, 80, 90, 100];
  const out = [];

  out.push(`╭━━━ 📜 *TODOS OS PLANOS*`);
  out.push(`│`);
  out.push(`├› 💡 Pague com *${MOEDA_ABREV}* (1 ${MOEDA_ABREV} = R$ 1)`);
  out.push(`├› 💳 Recarregue com \`${p}recarga <valor>\``);
  out.push(`│`);

  out.push(`┣━━━ ⚡ *ALUGUEL DO BOT* (grupo)`);
  for (const pl of planosAluguel) {
    out.push(`├› ⚡ *${pl.label}* — ${MOEDA_EMOJI} ${pl.precoRC} ${MOEDA_ABREV}  \`${p}alugar ${pl.id}\``);
  }
  out.push(`│`);

  if (PLANOS_VIP.length) {
    out.push(`┣━━━ 💎 *VIP DE USUÁRIO*`);
    for (const pl of PLANOS_VIP) {
      out.push(`├› 💎 *${pl.label}* — ${MOEDA_EMOJI} ${pl.precoRC} ${MOEDA_ABREV}  \`${p}comprarvip ${pl.id}\``);
    }
    out.push(`│`);
  }

  if (PLANOS_VIPGP.length) {
    out.push(`┣━━━ 👑 *VIP DE GRUPO*`);
    for (const pl of PLANOS_VIPGP) {
      out.push(`├› 👑 *${pl.label}* — ${MOEDA_EMOJI} ${pl.precoRC} ${MOEDA_ABREV}  \`${p}comprarvipgp ${pl.id}\``);
    }
    out.push(`│`);
  }

  out.push(`┣━━━ 🪙 *PACOTES DE RECARGA (${MOEDA_ABREV})*`);
  for (const v of VALORES_RECARGA) {
    out.push(`├› 🪙 *R$ ${v.toFixed(2)}* → ${v} ${MOEDA_ABREV}  \`${p}recarga ${v}\``);
  }
  out.push(`│`);

  if (extra.rodape) { out.push(`├› ${extra.rodape}`); out.push(`│`); }

  out.push(`├› 🎁 Teste grátis (3 dias): \`${p}cortesia\``);
  out.push(`├› 💬 Suporte wa.me/${SUPORTE_NUM}`);
  out.push(`╰› 🩷 Rayssa MD`);
  const corpo = out.join("\n");

  if (usaBotoes(ctx) && botoesPlanos) {
    const rowsAlug = planosAluguel.map(pl => ({
      title: `⚡ ${pl.label}`,
      description: `${pl.precoRC} ${MOEDA_ABREV}`,
      id: `pag_plano_${pl.id}`,
    }));
    rowsAlug.push({
      title: `🎁 Teste grátis (3 dias)`,
      description: `Cortesia — primeira vez`,
      id: `pag_cortesia`,
    });
    const secoes = [
      { title: "⚡ Aluguel do bot", rows: rowsAlug },
    ];
    try {
      await enviarBotoes(ctx, {
        body:   corpo,
        footer: "🩷 Rayssa MD",
        botoes: [
          btn.lista("📦 Escolher plano de aluguel", secoes),
          btn.url("🎧 Suporte", `https://wa.me/${SUPORTE_NUM}`),
        ],
      });
      return;
    } catch {}
  }

  const numerada = [
    ...planosAluguel.map((pl, i) => `*${i+1}.* ${pl.label} — ${pl.preco}`),
    `*${planosAluguel.length+1}.* 🎁 Teste grátis (3 dias) — Cortesia`,
  ].join("\n");
  await ctx.reply(__rmd_wrap(
    `${corpo}\n\n` +
    `Para alugar, responda com o *número* do plano:\n${numerada}`
  ));
}

// ════════════════════════════════════════════════════════════
//  HANDLER PRINCIPAL DO PV
// ════════════════════════════════════════════════════════════

async function processarPV(ctx) {
  if (ctx.eGrupo) return false;
  if (ctx.eCanal) return false;
  if (ctx.eDono || ctx.eAdminBot) return false;

  // ── Token gerado pelo site (RYMD-XXXXXX-XXXXXX) ┣━━━━━━━━━━━━━━
  const tokenSistema = getTokenSistema()
  if (tokenSistema?.processarTokenPV) {
    const tratou = await tokenSistema.processarTokenPV({ conn: ctx.conn, from: ctx.from || ctx.jid, body: ctx.texto, msg: ctx.msg })
    if (tratou) return true
  }

  const from   = ctx.from || ctx.jid;
  const sessao = getSessao(from);

  // ── iOS "1" → manda só o código PIX para copiar ┣━━━━━━━━━━━━━━
  // Usa ctx.autorJid (ja normalizado @s.whatsapp.net) para evitar
  // mismatch quando from vem como @lid em dispositivos novos.
  if (String(ctx.texto || "").trim() === "1") {
    const chave = ctx.autorJid || from;
    const pend  = _pixPendentes.get(chave) || _pixPendentes.get(from);
    if (pend) {
      try {
        await (ctx.conn || ctx.socket).sendMessage(
          from,
          { text: pend.copy_paste },
          pend.qrMsg ? { quoted: pend.qrMsg } : undefined,
        );
      } catch {}
      return true;
    }
  }
  let texto    = String(ctx.texto || "").trim();

  const inviteRaw = ctx.msg?.message?.groupInviteMessage?.inviteCode;
  if (inviteRaw && !texto) texto = `https://chat.whatsapp.com/${inviteRaw}`;

  // ── Normalização do texto ┣━━━━━━━━━━━━━━
  const norm = texto.toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9#!_]/g, " ").trim();

  if (/^[!#]?cancelar$/i.test(norm)) {
    delSessao(from);
    await ctx.reply(__rmd_wrap("🩷 Fluxo cancelado. Use *!alugar* quando quiser voltar."));
    return true;
  }

  // ── Etapa: aguardando link ┣━━━━━━━━━━━━━━
  if (sessao?.etapa === "aguardando_link") {
    if (/^[!#]?(alugar|aluguel|planos|contratar|renovar)\b/.test(norm)) {
      delSessao(from);
      return cmdAlugar(ctx);
    }
    if (/^[!#]?(teste|cortesia)\b/.test(norm)) {
      delSessao(from);
      return iniciarCortesia(ctx);
    }
    if (/^[!#]?(lojaray|loja|store|recarga|recarregar|saldo|meubot|meualuguel|meuplano)\b/.test(norm) || texto.startsWith('meubot_transferir:')) {
      delSessao(from);
      return false;
    }
    if (inviteRaw) texto = `https://chat.whatsapp.com/${inviteRaw}`;
    return etapaLink(ctx, sessao, texto);
  }

  // ── Etapa: aguardando PIX ┣━━━━━━━━━━━━━━
  if (sessao?.etapa === "aguardando_pix") {
    return etapaPix(ctx, sessao, texto);
  }

  const ehCmdAlugar = ["alugar", "#alugar", "!alugar", "planos", "#planos", "!planos",
                       "contratar", "renovar", "#renovar", "!renovar",
                       "teste", "#teste", "!teste", "cortesia", "#cortesia", "!cortesia"]
    .some(c => norm === c || norm.startsWith(c + " "));

  if (ehCmdAlugar) {
    if (/^[!#]?(teste|cortesia)\b/.test(norm)) return iniciarCortesia(ctx);
    return cmdAlugar(ctx);
  }

  if (/^pag_cortesia$/i.test(texto)) return iniciarCortesia(ctx);

  // ── Cancelar todos os planos (botão do "já tem plano") ──
  if (/^pag_cancelar_todos$/i.test(texto) || (sessao?.etapa === "ja_tem_plano" && /^3$/.test(texto))) {
    const removidos = cancelarTodosPlanosUsuario(from) || [];
    delSessao(from);
    if (!removidos.length) {
      await ctx.reply(__rmd_wrap("🩷 Você não tinha planos ativos para cancelar."));
      return true;
    }
    for (const gj of removidos) {
      try { await (ctx.conn || ctx.socket).sendMessage(gj, {
        text:
          `╭── ❌ *PLANO CANCELADO PELO CLIENTE* ╮\n┃\n├› O assinante encerrou o aluguel.\n├› Bot sairá em instantes.\n┃\n╰┣━━━━━━━━━━━━━━╯`,
      }); } catch {}
      try { await (ctx.conn || ctx.socket).groupLeave(gj); } catch {}
    }
    await ctx.reply(__rmd_wrap(
      `╭── ✅ *PLANOS CANCELADOS* ──────╮\n┃\n├› ${removidos.length} plano(s) removido(s).\n├› Use *!alugar* quando quiser voltar.\n┃\n╰┣━━━━━━━━━━━━━━╯`
    ));
    return true;
  }

  // ── Resposta numérica do menu "ja_tem_plano" ──
  if (sessao?.etapa === "ja_tem_plano") {
    if (/^1$/.test(texto)) { delSessao(from); ctx.texto = "!alugar renovar"; return cmdAlugar(ctx); }
    if (/^2$/.test(texto)) { delSessao(from); ctx.texto = "!alugar novo";    return cmdAlugar(ctx); }
    await ctx.reply(__rmd_wrap("🩷 Responda *1*, *2* ou *3* — ou envie *cancelar*."));
    return true;
  }

  const matchPlano = texto.match(/^pag_plano_(\d+)$/i);
  if (matchPlano) {
    const plano = getPlanosAluguel().find(p => p.id === Number(matchPlano[1]));
    if (plano) return iniciarPagamento(ctx, plano);
  }

  if (sessao?.etapa === "escolhendo_plano") {
    if (/^\d+$/.test(texto)) {
      const idx = Number(texto) - 1;
      const planosAluguel = getPlanosAluguel();
      if (idx >= 0 && idx < planosAluguel.length) return iniciarPagamento(ctx, planosAluguel[idx]);
      if (idx === planosAluguel.length) return iniciarCortesia(ctx);
    }
    await ctx.reply(__rmd_wrap(
      `🩷 Você está escolhendo um plano. Responda com o *número* da opção,\n` +
      `ou envie *cancelar* para sair.`
    ));
    return true;
  }

  // ── Cmds da lojaray passam SEMPRE — independente do nível de bloqueio ┣━━━
  const CMDS_LOJA = new Set([
    "lojaray","loja","catalogo","catálogo","store",
    "alugar","contratar","renovar","planos",
    "recarga","recarregar","depositar","addcoins","comprarrc","comprarraycoin",
    "saldo","moedas","coins","carteira","wallet","me_saldo","raycoin","rc",
    "cortesia","gratis","teste","freetrial",
    "comprarvip","assinarvip","virarvip",
    "comprarvipgp","assinarvipgp","viparlivre","comprarvipgrupo",
    "meubot","meualuguel","meuplano","minhaassinatura","status_aluguel",
    "transferirsaldo","transferir","enviarsaldo","pagarusuario",
  ]);
  {
    const prefixos = ["!", "#", "/", ".", "$", ctx.prefixo].filter(Boolean);
    const txtRaw   = String(ctx.texto || "").trim();
    // rowId de botão do meubot passa sempre
    if (txtRaw.startsWith("meubot_transferir:")) return false;
    const corpo    = prefixos.reduce((t, p) => t.startsWith(p) ? t.slice(p.length).trim() : t, txtRaw);
    const cmdDigitado = corpo.split(/\s+/)[0]?.toLowerCase() || "";
    if (CMDS_LOJA.has(cmdDigitado)) return false; // deixa o handler executar
  }

  // ── Sistema de 3 avisos progressivos ┣━━━━━━━━━━━━━━
  const nivel = Number(sessao?.bloqueio_avisado || 0);
  const nome  = ctx.autorNome || ctx.autorNumber || "você";

  if (nivel === 0) {
    // 1º aviso — boas-vindas padrão
    await enviarBoasVindasPV(ctx);
    setSessao(from, { etapa: "pv_silencio", bloqueio_avisado: 1 });
    return true;
  }

  if (nivel === 1) {
    // 2º aviso — alerta firme + planos
    const aviso =
      `╭── ⚠️ *RAYSSA MD — AVISO* ─────╮\n` +
      `┃\n` +
      `├› Ei *${nome}*, aqui não\n` +
      `├› aturamos conversas paralelas.\n` +
      `┃\n` +
      `├› Este PV é *exclusivo* pra\n` +
      `├› contratar a Rayssa MD.\n` +
      `┃\n` +
      `├› Caso queira alugar, use os\n` +
      `├› botões abaixo ou digite\n` +
      `├› *!alugar* pra ver os planos.\n` +
      `┃\n` +
      `╰┣━━━━━━━━━━━━━━╯`;
    try {
      if (usaBotoes(ctx)) {
        await enviarBotoes(ctx, {
          body: aviso,
          footer: "🩷 Rayssa MD",
          botoes: [
            btn.quick("🛒 Ver planos", "!alugar"),
            btn.quick("🎁 Teste grátis", "!cortesia"),
            btn.url("🌐 Alugar pelo site", SITE_URL),
            btn.url("🎧 Suporte", `https://wa.me/${SUPORTE_NUM}`),
          ],
        });
      } else {
        await ctx.reply(__rmd_wrap(aviso));
      }
    } catch { try { await ctx.reply(__rmd_wrap(aviso)); } catch {} }
    setSessao(from, { etapa: "pv_silencio", bloqueio_avisado: 2 });
    return true;
  }

  if (nivel === 2) {
    // 3º aviso — informa que vai ignorar daqui em diante
    const aviso =
      `╭── 🤖 *RAYSSA MD* ┣━━━━━━━━━━━━━━╮\n` +
      `┃\n` +
      `├› *${nome}*, a partir de agora\n` +
      `├› vou apenas *ignorar* suas\n` +
      `├› mensagens que não forem\n` +
      `├› comando de aluguel.\n` +
      `┃\n` +
      `├› Caso queira alugar, estou à\n` +
      `├› disposição — é só digitar\n` +
      `├› *!alugar* a qualquer momento.\n` +
      `┃\n` +
      `╰┣━━━━━━━━━━━━━━╯`;
    try { await ctx.reply(__rmd_wrap(aviso)); } catch {}
    setSessao(from, { etapa: "pv_silencio", bloqueio_avisado: 3 });
    return true;
  }

  // Nível 3+ — ignora silenciosamente qualquer mensagem que não seja !alugar
  return true;
}

// ════════════════════════════════════════════════════════════
//  COMANDO: alugar
// ════════════════════════════════════════════════════════════

async function cmdAlugar(ctx) {
  const from = ctx.from || ctx.jid;
  delSessao(from);

  // Verifica se o usuário já tem planos ativos
  let planosAtivos = [];
  try { planosAtivos = listarPlanosDoUsuario(from) || []; } catch {}

  // Se já tem plano(s) e NÃO acabou de pedir "novo" ou "renovar" → mostra menu
  const arg = (ctx.texto || "").toLowerCase();
  const querNovo    = /\bnovo\b/.test(arg);
  const querRenovar = /\brenovar\b/.test(arg);

  if (planosAtivos.length > 0 && !querNovo && !querRenovar) {
    return mostrarMenuJaTemPlano(ctx, planosAtivos);
  }

  const alugAtivo = Q.getAlugUser.get(from);
  let rodape = "";
  if (alugAtivo && alugAtivo.expira_em > Date.now()) {
    const dias = Math.ceil((alugAtivo.expira_em - Date.now()) / 86400000);
    rodape = querRenovar
      ? `🔄 Renovação: dias somam ao plano atual (${dias}d restantes).`
      : `🆕 Plano para *outro grupo*. Plano atual segue intacto.`;
  } else if (querRenovar) {
    rodape = `🔄 Você escolheu *renovar*.`;
  }
  await enviarListaPlanos(ctx, { rodape });
  setSessao(from, { etapa: "escolhendo_plano", dados: JSON.stringify({ modo: querRenovar ? "renovar" : (querNovo ? "novo" : "auto") }) });
  return true;
}

async function mostrarMenuJaTemPlano(ctx, planos) {
  const from = ctx.from || ctx.jid;
  const linhasPlanos = planos.slice(0, 6).map((p, i) => {
    const id   = p.group_jid.replace("@g.us", "");
    const nome = p.nome_grupo ? ` — ${p.nome_grupo}` : "";
    return `├› ${i + 1}. ⏳ ${formatarTempo(p.horas)}${nome}\n├›    🪪 \`${id}\``;
  }).join("\n");

  const corpo =
    `╭── 🩷 *VOCÊ JÁ TEM PLANO ATIVO* ╮\n` +
    `┃\n` +
    `├› 📦 Planos vinculados ao seu número:\n` +
    linhasPlanos + `\n` +
    `┃\n` +
    `├› O que deseja fazer?\n` +
    `┃\n` +
    `╰┣━━━━━━━━━━━━━━╯`;

  if (usaBotoes(ctx)) {
    try {
      await enviarBotoes(ctx, {
        body: corpo,
        footer: "🩷 Rayssa MD",
        botoes: [
          btn.quick("🔄 Renovar plano atual",     "!alugar renovar"),
          btn.quick("➕ Plano para outro grupo",  "!alugar novo"),
          btn.quick("❌ Cancelar todos os planos", "pag_cancelar_todos"),
        ],
      });
      setSessao(from, { etapa: "ja_tem_plano" });
      return true;
    } catch {}
  }

  await ctx.reply(__rmd_wrap(
    `${corpo}\n\n` +
    `Responda:\n` +
    `*1* — 🔄 Renovar plano atual\n` +
    `*2* — ➕ Novo plano para outro grupo\n` +
    `*3* — ❌ Cancelar todos os planos`
  ));
  setSessao(from, { etapa: "ja_tem_plano" });
  return true;
}

// ════════════════════════════════════════════════════════════
//  INICIAR CORTESIA (teste grátis 24h)
// ════════════════════════════════════════════════════════════

async function iniciarCortesia(ctx) {
  const from = ctx.from || ctx.jid;
  const dono = (getDbConfig?.("dono_principal", "")) || "";

  // ── Verifica se o usuário pode usar cortesia ┣━━━━━━━━━━━━━━
  
  if (!podeCortesia(from)) {
    await ctx.reply(__rmd_wrap(
      `╭── ⚠️ *CORTESIA INDISPONÍVEL* ──╮\n` +
      `┃\n` +
      `├› Você já usou sua cortesia.\n` +
      `┃\n` +
      `├› Para uma nova, solicite ao\n` +
      `├› *dono* do bot a autorização.\n` +
      `┃\n` +
      `├› Ou contrate um plano:\n` +
      `├› *!alugar*\n` +
      `┃\n` +
      (dono ? `├› Suporte: wa.me/${dono}\n┃\n` : "") +
      `╰┣━━━━━━━━━━━━━━╯`
    ));
    return true;
  }

  // ── Cria registro pendente ┣━━━━━━━━━━━━━━
  const planoCort = { id: 0, dias: 3, horas: 72, label: "Cortesia 3 dias", valor: 0 };
  const aluguelId = Q.criarAlug.run(from, planoCort.id, planoCort.dias, planoCort.valor, Date.now()).lastInsertRowid;

  setSessao(from, {
    etapa:    "aguardando_link",
    plano_id: planoCort.id,
    dados:    JSON.stringify({ aluguelId, cortesia: true }),
  });

  await ctx.reply(__rmd_wrap(
    `╭── 🎁 *TESTE GRÁTIS — 3 DIAS* ──╮\n` +
    `┃\n` +
    `├› A cortesia é única por usuário.\n` +
    `┃\n` +
    `├› Envie agora o *link do grupo*\n` +
    `├› onde deseja ativar o bot:\n` +
    `┃\n` +
    `├› Exemplo:\n` +
    `├› https://chat.whatsapp.com/...\n` +
    `┃\n` +
    (dono ? `├› Suporte: wa.me/${dono}\n┃\n` : "") +
    `╰┣━━━━━━━━━━━━━━╯`
  ));
  return true;
}

// ════════════════════════════════════════════════════════════
//  INICIAR PAGAMENTO
// ════════════════════════════════════════════════════════════

async function iniciarPagamento(ctx, plano) {
  const from = ctx.from || ctx.jid;
  await ctx.reply(__rmd_wrap("⏳ *Gerando PIX...*"));

  // Preserva o modo escolhido em cmdAlugar (novo/renovar)
  let modo = "auto";
  try {
    const s = getSessao(from);
    if (s?.dados) { const d = JSON.parse(s.dados); if (d?.modo) modo = d.modo; }
  } catch {}

  const aluguelId = Q.criarAlug.run(from, plano.id, plano.dias, plano.valor, Date.now()).lastInsertRowid;

  const pix = await mpCriarPix(plano.valor, `Rayssa MD - ${plano.label}`);
  if (!pix) {
    Q.cancelar.run(aluguelId);
    delSessao(from);
    await ctx.reply(__rmd_wrap(
      `╭── ❌ *ERRO AO GERAR PIX* ──────╮\n` +
      `┃\n` +
      `├› Não foi possível gerar o PIX.\n` +
      `├› Tente novamente com *!alugar*\n` +
      `├› ou fale com o suporte:\n` +
      `├› wa.me/${SUPORTE_NUM}\n` +
      `┃\n` +
      `╰┣━━━━━━━━━━━━━━╯`
    ));
    return true;
  }

  Q.vincPay.run(String(pix.payment_id), aluguelId);

  setSessao(from, {
    etapa:      "aguardando_pix",
    plano_id:   plano.id,
    payment_id: pix.payment_id,
    expira_pix: pix.expira_em,
    dados:      JSON.stringify({ aluguelId, copy_paste: pix.copy_paste, modo }),
  });

  await enviarTelaPix(ctx, pix, plano);
  iniciarPolling(ctx, pix.payment_id, aluguelId, plano);
  return true;
}

async function enviarTelaPix(ctx, pix, plano) {
  const from = ctx.from || ctx.jid;
  const conn = ctx.conn || ctx.socket;

  const captionComBotoes =
    `╭── 💳 *PAGAMENTO GERADO* ──────╮\n` +
    `┃\n` +
    `├› 🩷 *${plano.label}* — ${fmtValor(pix.valor)}\n` +
    `├› ⏳ Expira em *${PIX_EXPIRA_MIN} minutos*\n` +
    `┃\n` +
    `├› 📲 Use os botões abaixo para\n` +
    `├› copiar o código ou cancelar.\n` +
    `┃\n` +
    `╰┣━━━━━━━━━━━━━━╯`;

  const captionSemBotoes =
    `╭── 💳 *PAGAMENTO GERADO* ──────╮\n` +
    `┃\n` +
    `├› 🩷 *${plano.label}* — ${fmtValor(pix.valor)}\n` +
    `├› ⏳ Expira em *${PIX_EXPIRA_MIN} minutos*\n` +
    `┃\n` +
    `├› 📋 *PIX COPIA E COLA:*\n` +
    `┃\n` +
    `╰┣━━━━━━━━━━━━━━╯\n\n` +
    `\`\`\`${pix.copy_paste}\`\`\`\n\n` +
    `❌ Para cancelar: *!cancelar*`;

  if (usaBotoes(ctx) && pix.qr_base64) {
    try {
      const botoes = [
        btn.copy("📋 Copiar código PIX", pix.copy_paste),
        btn.quick("❌ Cancelar",          "pag_cancelar"),
      ];
      const ok = await enviarBotoes(ctx, {
        image:   Buffer.from(pix.qr_base64, "base64"),
        caption: captionComBotoes,
        footer:  "🩷 Rayssa MD",
        botoes,
      });
      if (ok) return;
    } catch (e) {
      logger?.warn?.(`[PAG] enviarBotoes PIX falhou: ${e.message}`);
    }
  }

  if (pix.qr_base64) {
    try {
      await conn.sendMessage(from, {
        image:   Buffer.from(pix.qr_base64, "base64"),
        caption: captionSemBotoes,
      }, { quoted: ctx.msg });
      return;
    } catch (e) {
      logger?.warn?.(`[PAG] envio foto PIX falhou: ${e.message}`);
    }
  }

  await ctx.reply(__rmd_wrap(captionSemBotoes));
}

// ════════════════════════════════════════════════════════════
//  ETAPA: aguardando_pix
// ════════════════════════════════════════════════════════════

async function etapaPix(ctx, sessao, texto) {
  const from = ctx.from || ctx.jid;
  const norm = texto.toLowerCase().trim().replace(/^[!#/]/, "");
  let dados = {};
  try { dados = sessao.dados ? JSON.parse(sessao.dados) : {}; } catch {}

  if (["pag_cancelar", "cancelar", "cancelar_pix"].includes(norm)) {
    const tm = _pool.get(sessao.payment_id);
    if (tm) { clearInterval(tm); _pool.delete(sessao.payment_id); }
    if (dados.aluguelId) Q.cancelar.run(dados.aluguelId);
    delSessao(from);

    const corpo =
      `╭── 🚫 *PAGAMENTO CANCELADO* ───╮\n` +
      `┃\n` +
      `├› PIX cancelado com sucesso.\n` +
      `├› Use *!alugar* para recomeçar.\n` +
      `┃\n` +
      `╰┣━━━━━━━━━━━━━━╯`;

    if (usaBotoes(ctx)) {
      await enviarBotoes(ctx, {
        body:   corpo,
        footer: "🩷 Rayssa MD",
        botoes: [btn.quick("🛒 Novo aluguel", "!alugar")],
      }).catch(() => ctx.reply(__rmd_wrap(corpo)));
    } else {
      await ctx.reply(__rmd_wrap(corpo));
    }
    setSessao(from, { etapa: "pv_silencio", bloqueio_avisado: 1 });
    return true;
  }

  if (["alugar", "planos", "renovar", "contratar"].includes(norm)) {
    const tm = _pool.get(sessao.payment_id);
    if (tm) { clearInterval(tm); _pool.delete(sessao.payment_id); }
    if (dados.aluguelId) Q.cancelar.run(dados.aluguelId);
    delSessao(from);
    return cmdAlugar(ctx);
  }

  return true;
}

// ════════════════════════════════════════════════════════════
//  POLLING PIX
// ════════════════════════════════════════════════════════════

function iniciarPolling(ctx, payment_id, aluguelId, plano) {
  if (_pool.has(payment_id)) return;
  const INTERVALO = 8000;
  const MAX = Math.ceil((PIX_EXPIRA_MIN * 60_000 + 30_000) / INTERVALO);
  let tentativas = 0;
  const from = ctx.from || ctx.jid;

  const timer = setInterval(async () => {
    tentativas++;
    try {
      if (Q.jaAprovado.get(String(payment_id))) {
        clearInterval(timer); _pool.delete(payment_id);
        await pagamentoAprovado(ctx, aluguelId, plano);
        return;
      }
      const status = await mpVerificar(payment_id);
      if (status === "approved") {
        Q.aprovado.run(String(payment_id), Date.now());
        clearInterval(timer); _pool.delete(payment_id);
        await pagamentoAprovado(ctx, aluguelId, plano);
        return;
      }
    } catch (e) {
      logger.error(`[PAG] polling: ${e.message}`);
    }

    if (tentativas >= MAX) {
      clearInterval(timer); _pool.delete(payment_id);
      const s = getSessao(from);
      if (s && s.payment_id === payment_id) {
        Q.cancelar.run(aluguelId);
        delSessao(from);
        try {
          await (ctx.conn || ctx.socket)?.sendMessage(from, {
            text:
              `╭── ⌛ *PIX EXPIRADO* ┣━━━━━━━━━━━━━━╮\n` +
              `┃\n` +
              `├› O tempo do PIX acabou.\n` +
              `├› Use *!alugar* para gerar novo.\n` +
              `┃\n` +
              `╰┣━━━━━━━━━━━━━━╯`,
          }, ctx.msg ? { quoted: ctx.msg } : undefined);
        } catch {}
      }
    }
  }, INTERVALO);

  _pool.set(payment_id, timer);
}

// ════════════════════════════════════════════════════════════
//  PAGAMENTO APROVADO → pede link do grupo (ou renova direto)
// ════════════════════════════════════════════════════════════

async function pagamentoAprovado(ctx, aluguelId, plano) {
  const from = ctx.from || ctx.jid;
  const conn = ctx.conn || ctx.socket;

  // Recupera o "modo" escolhido (renovar = auto-extender no grupo atual;
  // novo = obrigar usuário a enviar link de outro grupo)
  let modo = "auto";
  try {
    const a = Q.getAlug.get(aluguelId);
    // ignorado — modo veio via sessão
    const s = Q.getSessao.get(from);
    if (s?.dados) { const d = JSON.parse(s.dados); if (d?.modo) modo = d.modo; }
  } catch {}

  const alugAtivo = Q.getAlugUser.get(from);
  const podeAutoRenovar = modo !== "novo" && alugAtivo && alugAtivo.grupo_jid && alugAtivo.expira_em > Date.now();

  if (podeAutoRenovar) {
    const grupoJid    = alugAtivo.grupo_jid;
    const agora       = Date.now();
    const baseExpira  = Math.max(alugAtivo.expira_em, agora);
    const novaExpira  = baseExpira + plano.dias * 86400000;

    db.prepare(`UPDATE pag_alugueis SET status='ativo', grupo_jid=?, ativado_em=COALESCE(ativado_em,?), expira_em=? WHERE id=?`)
      .run(String(grupoJid), agora, novaExpira, alugAtivo.id);
    try { Q.cancelar.run(aluguelId); } catch {}

    try { addAluguel(String(grupoJid), from, plano.horas); } catch {}

    delSessao(from);

    await conn?.sendMessage(from, {
      text:
        `╭── ✅ *RENOVADO COM SUCESSO!* ──╮\n` +
        `┃\n` +
        `├› 🩷 Plano: *${plano.label}*\n` +
        `├› 📆 Válido até: *${fmtData(novaExpira)}*\n` +
        `┃\n` +
        `├› Seu aluguel foi renovado no\n` +
        `├› mesmo grupo automaticamente! ✅\n` +
        `┃\n` +
        `╰┣━━━━━━━━━━━━━━╯`,
    });

    try {
      await conn?.sendMessage(String(grupoJid), {
        text:
          `╭── 🩷 *PLANO RENOVADO* ──────╮\n` +
          `┃\n` +
          `├› @${from.split("@")[0]} renovou o bot.\n` +
          `├› 📦 Plano: *${plano.label}*\n` +
          `├› 📆 Válido até: *${fmtData(novaExpira)}*\n` +
          `┃\n` +
          `╰┣━━━━━━━━━━━━━━╯`,
        mentions: [from],
      });
    } catch {}
    return;
  }


  setSessao(from, {
    etapa:    "aguardando_link",
    plano_id: plano.id,
    dados:    JSON.stringify({ aluguelId }),
  });

  await conn?.sendMessage(from, {
    text:
      `╭── ✅ *PAGAMENTO APROVADO!* ────╮\n` +
      `┃\n` +
      `├› 🩷 Plano: *${plano.label}*\n` +
      `┃\n` +
      `├› Agora envie o *link do grupo*\n` +
      `├› onde deseja ativar o bot:\n` +
      `┃\n` +
      `├› Exemplo:\n` +
      `├› https://chat.whatsapp.com/...\n` +
      `┃\n` +
      `╰┣━━━━━━━━━━━━━━╯`,
  });
}

// ════════════════════════════════════════════════════════════
//  ATIVAR GRUPO
// ════════════════════════════════════════════════════════════

async function _ativarGrupo(conn, grupoJid, from, plano, aluguelId, dados) {
  const agora  = Date.now();
  const ehCortesia = plano.id === 0;

  // Segurança extra (defesa em profundidade): se for cortesia e o grupo já
  // tiver cortesia ativa, bloqueia ANTES de tocar em pag_alugueis/aluguel.
  // (O fluxo normal já bloqueia isso antes de chegar aqui — ver etapaLink.)
  if (ehCortesia && isCortesia(String(grupoJid))) {
    try { Q.cancelar.run(aluguelId); } catch {}
    try {
      await conn.sendMessage(from, {
        text:
          `╭── ❌ *GRUPO JÁ TEM CORTESIA* ──╮\n┃\n` +
          `├› Este grupo já está com a\n` +
          `├› cortesia ativa no momento.\n┃\n` +
          `├› Cada grupo tem direito a\n` +
          `├› apenas *1 cortesia*.\n┃\n` +
          `╰┣━━━━━━━━━━━━━━╯`,
      });
    } catch {}
    return;
  }

  // Verifica se já existe um pag_alugueis ativo p/ esse grupo (de qualquer user).
  // Se sim, ESTENDE o expira_em e troca o user_jid p/ o novo pagador (transferência).
  const existente = Q.getAlugGrupo.get(String(grupoJid));
  let expira, donoPrev = null;
  if (existente && existente.expira_em > agora && plano.id !== 0) {
    donoPrev = existente.user_jid;
    expira   = existente.expira_em + plano.dias * 86400000;
    // marca a row "nova" como cancelada (não duplica) e estende a existente
    try { Q.cancelar.run(aluguelId); } catch {}
    db.prepare(`UPDATE pag_alugueis SET user_jid=?, expira_em=?, ativado_em=COALESCE(ativado_em,?), aviso_3d=0, aviso_1d=0, aviso_0d=0 WHERE id=?`)
      .run(String(from), expira, agora, existente.id);
  } else {
    expira = agora + plano.dias * 86400000;
    Q.ativar.run(String(grupoJid), agora, expira, aluguelId);
  }

  let resAlu = null;
  try {
    if (ehCortesia) {
      addCortesia(String(grupoJid));
      markCortesiaUsada(from);
    } else {
      resAlu = addAluguel(String(grupoJid), from, plano.horas);
    }
  } catch {}

  // Avisa no PV do cliente
  try {
    const cabe = resAlu?.transferido
      ? `🔁 *ASSINANTE TRANSFERIDO!*`
      : (resAlu?.renovado ? `🔄 *PLANO RENOVADO!*` : `✅ *BOT ATIVADO!*`);
    await conn.sendMessage(from, {
      text:
        `╭── ${cabe} ┣━━━━━━━━━━━━━━╮\n` +
        `┃\n` +
        `├› 🩷 Plano: *${plano.label}*\n` +
        (resAlu?.renovado ? `├› ➕ Dias adicionados ao grupo.\n` : ``) +
        `├› 📆 Válido até: *${fmtData(expira)}*\n` +
        `┃\n` +
        `├› Obrigado por escolher o\n` +
        `├› *Rayssa MD*! 🩷\n` +
        `┃\n` +
        `╰┣━━━━━━━━━━━━━━╯`,
    });
  } catch {}

  // Avisa no grupo
  try {
    await conn.sendMessage(String(grupoJid), {
      text:
        `╭── 🩷 *RAYSSA MD ${resAlu?.renovado ? "RENOVADO" : "ATIVADO"}* ──╮\n` +
        `┃\n` +
        `├› @${from.split("@")[0]} ${resAlu?.transferido ? "assumiu" : (resAlu?.renovado ? "renovou" : "ativou")} o bot.\n` +
        `├› 📦 Plano: *${plano.label}*\n` +
        `├› 📆 Válido até: *${fmtData(expira)}*\n` +
        `┃\n` +
        `╰┣━━━━━━━━━━━━━━╯`,
      mentions: [from],
    });
  } catch {}

  // Avisa o assinante anterior se houve transferência
  if (resAlu?.transferido && donoPrev && donoPrev !== from) {
    try {
      await conn.sendMessage(donoPrev, {
        text:
          `╭── ⚠️ *PLANO TRANSFERIDO* ───────╮\n┃\n` +
          `├› Outro usuário assumiu o aluguel\n` +
          `├› do grupo \`${String(grupoJid).split("@")[0]}\`.\n` +
          `├› Seu acesso a esse plano acabou.\n┃\n╰┣━━━━━━━━━━━━━━╯`,
      });
    } catch {}
  }
}

// ════════════════════════════════════════════════════════════
//  ETAPA: aguardando_link
// ════════════════════════════════════════════════════════════

async function etapaLink(ctx, sessao, texto) {
  const from = ctx.from || ctx.jid;
  const conn = ctx.conn || ctx.socket;
  const match = String(texto || "").match(/chat\.whatsapp\.com\/([A-Za-z0-9_-]+)/);
  const code  = match?.[1] || ctx.msg?.message?.groupInviteMessage?.inviteCode || null;

  if (!code) {
    await ctx.reply(__rmd_wrap(
      `❓ *Link inválido.*\n\n` +
      `Envie o link de convite do grupo:\n` +
      `*https://chat.whatsapp.com/...*`
    ));
    return true;
  }

  let dados = {};
  try { dados = sessao.dados ? JSON.parse(sessao.dados) : {}; } catch {}
  if (!dados.aluguelId) {
    await ctx.reply(__rmd_wrap("❌ Sessão inválida. Use *!alugar* para recomeçar."));
    delSessao(from);
    return true;
  }

  const ehCortesia = !!dados.cortesia || sessao.plano_id === 0;
  const planosAluguel = getPlanosAluguel();
  const plano = ehCortesia
    ? { id: 0, dias: 3, horas: 72, label: "Cortesia 3 dias", valor: 0 }
    : (planosAluguel.find(p => p.id === (sessao.plano_id || dados.plano_id)) || planosAluguel[0]);

  // ── Cortesia: re-verifica se o usuário ainda pode ┣━━━━━━━━━━━━━━
  if (ehCortesia) {
    
    if (!podeCortesia(from)) {
      await ctx.reply(__rmd_wrap(
        `⚠️ Você já usou sua cortesia.\nSolicite autorização ao dono ou use *!alugar*.`
      ));
      Q.cancelar.run(dados.aluguelId);
      delSessao(from);
      return true;
    }
  }

  await ctx.reply(__rmd_wrap("⏳ *Entrando no grupo...*"));

  let grupoJid = null;

  try {
    // Tenta obter JID do grupo antes de entrar
    try {
      const info = await conn.groupGetInviteInfo(code).catch(() => null);
      grupoJid = info?.id || null;
    } catch {}

    // Grupo já tem plano? Permite RENOVAR/TRANSFERIR para o assinante atual.
    // (regra solicitada: pessoa nova com plano + link do grupo → soma dias
    //  e troca o número assinante)
    // → continua o fluxo normalmente. _ativarGrupo cuida da soma/transfer.


    // Tenta entrar no grupo
    const resp = await conn.groupAcceptInvite(code);
    const jidRetornado = typeof resp === "string" ? resp : (resp?.id || resp?.gid || String(resp));

    if (jidRetornado && jidRetornado !== "[object Object]") {
      grupoJid = jidRetornado;
    }

  } catch (e) {
    const msg = String(e?.message || "").toLowerCase();

    // Grupo exige aprovação do ADM — ativa diretamente com JID obtido antes
    if (msg.includes("request") || msg.includes("pending") ||
        msg.includes("restricted") || msg.includes("approval")) {

      if (grupoJid && ehCortesia && isCortesia(String(grupoJid))) {
        await ctx.reply(__rmd_wrap(
          `╭── ❌ *GRUPO JÁ TEM CORTESIA* ──╮\n┃\n` +
          `├› Este grupo já está com a\n` +
          `├› cortesia ativa no momento.\n┃\n` +
          `├› Cada grupo tem direito a\n` +
          `├› apenas *1 cortesia*.\n┃\n` +
          `├› Para continuar usando o bot,\n` +
          `├› contrate um plano: *!alugar*\n┃\n` +
          `╰┣━━━━━━━━━━━━━━╯`
        ));
        Q.cancelar.run(dados.aluguelId);
        delSessao(from);
      } else if (grupoJid) {
        // Temos o JID → ativa sem entrar no grupo
        delSessao(from);
        await _ativarGrupo(conn, grupoJid, from, plano, dados.aluguelId, dados);
      } else {
        // Sem JID → não tem como ativar. Informa o usuário.
        await ctx.reply(__rmd_wrap(
          `╭── ❌ *NÃO FOI POSSÍVEL ATIVAR* ╮\n` +
          `┃\n` +
          `├› O grupo exige aprovação do ADM\n` +
          `├› e não foi possível identificá-lo.\n` +
          `┃\n` +
          `├› Peça ao ADM para remover a\n` +
          `├› aprovação ou use outro link.\n` +
          `┃\n` +
          `╰┣━━━━━━━━━━━━━━╯`
        ));
        Q.cancelar.run(dados.aluguelId);
        delSessao(from);
      }
      return true;
    }

    logger.error(`[PAG] etapaLink: ${e.message}`);
    await ctx.reply(__rmd_wrap(
      `╭── ❌ *ERRO AO ENTRAR NO GRUPO* ╮\n` +
      `┃\n` +
      `├› Verifique se:\n` +
      `├› • O link é válido\n` +
      `├› • O grupo aceita novos membros\n` +
      `┃\n` +
      `├› Tente enviar o link novamente.\n` +
      `┃\n` +
      `╰┣━━━━━━━━━━━━━━╯`
    ));
    return true;
  }

  if (!grupoJid || grupoJid === "[object Object]") {
    await ctx.reply(__rmd_wrap("❌ Não foi possível identificar o grupo. Tente novamente."));
    Q.cancelar.run(dados.aluguelId);
    delSessao(from);
    return true;
  }

  // Cortesia: bloqueia se ESTE GRUPO já recebeu cortesia antes (de qualquer usuário).
  // Aluguel pago continua permitindo renovação/transferência normalmente.
  if (ehCortesia && isCortesia(String(grupoJid))) {
    await ctx.reply(__rmd_wrap(
      `╭── ❌ *GRUPO JÁ TEM CORTESIA* ──╮\n┃\n` +
      `├› Este grupo já está com a\n` +
      `├› cortesia ativa no momento.\n┃\n` +
      `├› Cada grupo tem direito a\n` +
      `├› apenas *1 cortesia*.\n┃\n` +
      `├› Para continuar usando o bot,\n` +
      `├› contrate um plano: *!alugar*\n┃\n` +
      `╰┣━━━━━━━━━━━━━━╯`
    ));
    Q.cancelar.run(dados.aluguelId);
    delSessao(from);
    return true;
  }

  delSessao(from);
  await _ativarGrupo(conn, grupoJid, from, plano, dados.aluguelId, dados);
  return true;
}

// ════════════════════════════════════════════════════════════
//  HOOK: chamado quando bot entra em grupo novo
// ════════════════════════════════════════════════════════════
// Mantido por compatibilidade, mas com a nova lógica de ativar
// sem precisar de aprovação esse hook raramente será chamado.
async function onBotEnteredGroup(conn, grupoJid) {
  // Sem pendências para resolver na nova implementação
}

// ════════════════════════════════════════════════════════════
//  CRON: avisos e expiração (chamado a cada minuto)
// ════════════════════════════════════════════════════════════

async function tickPagamento() {
  if (!_conn) return;
  const agora = Date.now();

  Q.limparSess.run(agora);
  Q.limparPend.run(agora - 30 * 60_000);

  for (const a of Q.ativos.all()) {
    if (!a.expira_em) continue;

    if (a.expira_em <= agora) {
      Q.expirar.run(a.id);

      const txt =
        `╭── ❌ *RAYSSA — ALUGUEL EXPIRADO*\n` +
        `┃\n` +
        `├› O período do seu plano acabou.\n` +
        `├› Use *!alugar* no PV para renovar.\n` +
        `┃\n` +
        `╰┣━━━━━━━━━━━━━━╯`;

      // Avisa no grupo antes de sair
      if (a.grupo_jid) {
        try { await _conn.sendMessage(a.grupo_jid, { text: txt }); } catch {}
        // Sai do grupo
        try { await _conn.groupLeave(a.grupo_jid); } catch {}
        // Remove do banco de aluguel também
        try {
          
          delAluguel(a.grupo_jid);
        } catch {}
      }

      continue;
    }

    const msRestante = a.expira_em - agora;
    const dias       = msRestante / 86400000;
    const minutos    = msRestante / 60_000;

    // ── Cortesia: só avisa em 10min e 3min ┣━━━━━━━━━━━━━━
    if (a.plano_id === 0) {
      if (minutos <= 10 && minutos > 3 && !a.aviso_10m) {
        Q.setAviso10m.run(a.id);
        const txt =
          `╭── ⚠️ *RAYSSA — CORTESIA EXPIRA EM 10 MIN*\n` +
          `┃\n` +
          `├› Faltam apenas 10 minutos!\n` +
          `├› Renove agora: *!alugar*\n` +
          `┃\n` +
          `╰┣━━━━━━━━━━━━━━╯`;
        try { if (a.grupo_jid) await _conn.sendMessage(a.grupo_jid, { text: txt }); } catch {}
      } else if (minutos <= 3 && !a.aviso_3m) {
        Q.setAviso3m.run(a.id);
        const txt =
          `╭── 🚨 *RAYSSA — CORTESIA EXPIRA EM 3 MIN*\n` +
          `┃\n` +
          `├› Última chance! Renove: *!alugar*\n` +
          `┃\n` +
          `╰┣━━━━━━━━━━━━━━╯`;
        try { if (a.grupo_jid) await _conn.sendMessage(a.grupo_jid, { text: txt }); } catch {}
      }

    // ── Planos pagos: avisos normais ┣━━━━━━━━━━━━━━
    } else {
      if (dias <= 3 && dias > 1 && !a.aviso_3d) {
        Q.setAviso3d.run(a.id);
        const txt = `╭── ⚠️ *RAYSSA — EXPIRA EM 3 DIA(S)*\n┃\n├› Renove com *!alugar* no PV.\n┃\n╰┣━━━━━━━━━━━━━━╯`;
        try { if (a.grupo_jid) await _conn.sendMessage(a.grupo_jid, { text: txt }); } catch {}
      } else if (dias <= 1 && dias > 0.125 && !a.aviso_1d) {
        Q.setAviso1d.run(a.id);
        const txt = `╭── ⚠️ *RAYSSA — EXPIRA AMANHÃ*\n┃\n├› Renove com *!alugar* no PV.\n┃\n╰┣━━━━━━━━━━━━━━╯`;
        try { if (a.grupo_jid) await _conn.sendMessage(a.grupo_jid, { text: txt }); } catch {}
      } else if (dias <= 0.125 && !a.aviso_0d) {
        Q.setAviso0d.run(a.id);
        const txt = `╭── ⚠️ *RAYSSA — EXPIRA HOJE*\n┃\n├› Última chance! Renove: *!alugar*\n┃\n╰┣━━━━━━━━━━━━━━╯`;
        try { if (a.grupo_jid) await _conn.sendMessage(a.grupo_jid, { text: txt }); } catch {}
      }
    }
  }
}

// =====================================================================
//  COBRANÇA PERSONALIZADA — usada por vip.js / saldo.js / etc.
//  Reusa mpCriarPix + mpVerificar com callback de ativação.
// =====================================================================

db.exec(`
  CREATE TABLE IF NOT EXISTS pag_personalizado (
    payment_id  TEXT PRIMARY KEY,
    user_jid    TEXT NOT NULL,
    tipo        TEXT NOT NULL,
    valor       REAL NOT NULL,
    label       TEXT,
    extra       TEXT,
    status      TEXT NOT NULL DEFAULT 'pendente',
    criado_em   INTEGER NOT NULL,
    aprovado_em INTEGER
  );
`);

const _callbacksCobranca = new Map(); // payment_id → callback
// userJid → { copy_paste, qrMsg, valor, label, expira_em, payment_id }
const _pixPendentes = new Map();
function _getPixPendente(jid) { return _pixPendentes.get(jid) || null; }

const Qp = {
  ins:    db.prepare(`INSERT INTO pag_personalizado(payment_id,user_jid,tipo,valor,label,extra,status,criado_em)
                      VALUES(?,?,?,?,?,?,'pendente',?)`),
  pend:   db.prepare("SELECT * FROM pag_personalizado WHERE status='pendente'"),
  aprov:  db.prepare("UPDATE pag_personalizado SET status='aprovado', aprovado_em=? WHERE payment_id=?"),
  cancel: db.prepare("UPDATE pag_personalizado SET status='cancelado' WHERE payment_id=? AND status='pendente'"),
};

/**
 * Inicia uma cobrança PIX genérica (VIP, recarga de saldo, etc).
 *
 * @param {object} sock         conexão Baileys
 * @param {string} userJid
 * @param {object} dados        { tipo, valor, label, callback, ...extra }
 * @returns {Promise<{ok:boolean, msg:string, payment_id?:string}>}
 */
function _paymentReference(paymentId) {
  const digits = String(paymentId || "").replace(/\D/g, "");
  if (digits.length >= 8) return digits.slice(-8);
  return String(Math.floor(10_000_000 + Math.random() * 89_999_999));
}

function _pixMerchantName() {
  return String(
    process.env.PIX_MERCHANT_NAME ||
    MP?.merchant_name ||
    MP?.nome ||
    "Luis"
  ).trim().slice(0, 25) || "Luis";
}

function _nativePixParams({ pix, valor, label, reference, paymentStatus = "pending_buyer_confirmation" }) {
  const cents = Math.round(Number(valor) * 100);
  return {
    payment_configuration: "",
    payment_type: "",
    transaction_id: "",
    total_amount: { value: cents, offset: 100 },
    reference_id: reference,
    payment_settings: [
      {
        type: "pix_dynamic_code",
        pix_dynamic_code: {
          code: String(pix.copy_paste || ""),
          merchant_name: _pixMerchantName(),
          expiration_timestamp: Math.floor(Number(pix.expira_em || Date.now()) / 1000),
        },
      },
      {
        type: "cards",
        cards: { enabled: false, payment_gateway_checkout_enabled: false },
      },
    ],
    currency: "BRL",
    type: "physical-goods",
    payment_method: "pix",
    payment_status: paymentStatus,
    payment_timestamp: Math.floor(Date.now() / 1000),
    order: {
      status: "pending",
      description: "",
      subtotal: { value: cents, offset: 100 },
      order_type: "ORDER",
      items: [{
        name: String(label || "Fatura via Pix").slice(0, 80),
        amount: { value: cents, offset: 100 },
        quantity: 1,
        sale_amount: { value: cents, offset: 100 },
      }],
    },
    additional_note: "",
    share_payment_status: false,
    is_soft_deleted: false,
  };
}

async function _enviarCobrancaPixNativa(sock, destinoJid, pix, valor, label, quoted = null) {
  const reference = _paymentReference(pix.payment_id);
  const params = _nativePixParams({ pix, valor, label, reference });
  const payload = {
    interactiveMessage: {
      nativeFlowMessage: {
        buttons: [{
          name: "review_and_pay",
          buttonParamsJson: JSON.stringify(params),
        }],
        messageParamsJson: "",
      },
    },
  };

  const opts = quoted ? { quoted } : undefined;
  const msg = await sock.sendMessage(destinoJid, payload, opts);
  return { msg, reference, params };
}

async function _marcarCobrancaPagaNoWhatsApp(sock, destinoJid, pend) {
  if (!sock?.sendMessage || !pend?.reference) return false;

  const cents = Math.round(Number(pend.valor || 0) * 100);
  const base = pend?.nativeInitialParams && typeof pend.nativeInitialParams === "object"
    ? JSON.parse(JSON.stringify(pend.nativeInitialParams))
    : {
        total_amount: { value: cents, offset: 100 },
        reference_id: pend.reference,
        currency: "BRL",
        type: "physical-goods",
        payment_method: "pix",
        order: {
          status: "pending",
          subtotal: { value: cents, offset: 100 },
          order_type: "ORDER",
          items: [{
            name: String(pend.label || "Fatura via Pix").slice(0, 80),
            amount: { value: cents, offset: 100 },
            quantity: 1,
            sale_amount: { value: cents, offset: 100 },
          }],
        },
        share_payment_status: false,
        is_soft_deleted: false,
      };

  // Mantém EXATAMENTE a mesma referência/dados da cobrança inicial e altera
  // somente o estado do pagamento. Foi assim que o WhatsApp oficial atualizou
  // a cobrança capturada nos testes.
  base.reference_id = pend.reference;
  base.payment_method = "pix";
  base.payment_status = "captured";
  base.payment_timestamp = Math.floor(Date.now() / 1000);
  base.share_payment_status = false;
  base.is_soft_deleted = false;

  const originalKey = pend?.qrMsg?.key || null;
  const originalMessage = pend?.qrMsg?.message || null;

  const contextInfo = {};
  if (originalKey?.id) contextInfo.stanzaId = originalKey.id;
  if (originalMessage) contextInfo.quotedMessage = originalMessage;

  // A mensagem citada foi enviada pela própria Rayssa. Em grupo, informar o
  // autor correto do quoted ajuda o WhatsApp a associar payment_status ao card.
  let botParticipant = String(
    sock?.user?.lid ||
    sock?.user?.id ||
    originalKey?.participant ||
    originalKey?.participantPn ||
    originalKey?.participantAlt ||
    ""
  );
  if (botParticipant.includes(":") && botParticipant.includes("@")) {
    const [left, domain] = botParticipant.split("@");
    botParticipant = `${left.split(":")[0]}@${domain}`;
  }
  if (String(destinoJid).endsWith("@g.us") && botParticipant) {
    contextInfo.participant = botParticipant;
  }

  const interactiveMessage = {
    nativeFlowMessage: {
      buttons: [{
        name: "payment_status",
        buttonParamsJson: JSON.stringify(base),
      }],
      messageParamsJson: "{}",
    },
    contextInfo,
  };

  try {
    const statusMsg = await sock.sendMessage(destinoJid, { interactiveMessage });
    logger?.info?.(
      `[COBRANCA] status capturado enviado ref=${pend.reference} ` +
      `stanza=${originalKey?.id || "?"} statusMsg=${statusMsg?.key?.id || "?"}`
    );
    return true;
  } catch (e) {
    logger?.warn?.(`[COBRANCA] status nativo falhou: ${e?.message || e}`);
    return false;
  }
}

async function _atualizarPedidoNoWhatsApp(sock, destinoJid, pend, orderStatus) {
  if (!sock?.sendMessage || !pend?.reference) return false;

  const allowed = new Set(["preparing_to_ship", "completed"]);
  if (!allowed.has(orderStatus)) return false;

  const cents = Math.round(Number(pend.valor || 0) * 100);
  const base = pend?.nativeInitialParams && typeof pend.nativeInitialParams === "object"
    ? JSON.parse(JSON.stringify(pend.nativeInitialParams))
    : {
        total_amount: { value: cents, offset: 100 },
        reference_id: pend.reference,
        currency: "BRL",
        type: "physical-goods",
        payment_method: "confirm",
        payment_status: "captured",
        payment_timestamp: Math.floor(Date.now() / 1000),
        order: {
          status: orderStatus,
          subtotal: { value: cents, offset: 100 },
          order_type: "ORDER",
          items: [{
            name: String(pend.label || "Fatura via Pix").slice(0, 80),
            amount: { value: cents, offset: 100 },
            quantity: 1,
          }],
        },
        share_payment_status: false,
        is_soft_deleted: false,
      };

  // Payload reproduzido a partir do envelope emitido pelo próprio WhatsApp:
  // review_order + mesma reference_id + pagamento capturado + novo order.status.
  base.reference_id = pend.reference;
  base.payment_method = "confirm";
  base.payment_status = "captured";
  base.payment_timestamp = base.payment_timestamp || Math.floor(Date.now() / 1000);
  base.share_payment_status = false;
  base.is_soft_deleted = false;
  base.order = base.order || {};
  base.order.status = orderStatus;
  base.order.order_type = base.order.order_type || "ORDER";

  const originalKey = pend?.qrMsg?.key || null;
  const originalMessage = pend?.qrMsg?.message || null;
  const contextInfo = {};
  if (originalKey?.id) contextInfo.stanzaId = originalKey.id;
  if (originalMessage) contextInfo.quotedMessage = originalMessage;

  let botParticipant = String(
    sock?.user?.lid || sock?.user?.id || originalKey?.participant ||
    originalKey?.participantPn || originalKey?.participantAlt || ""
  );
  if (botParticipant.includes(":") && botParticipant.includes("@")) {
    const [left, domain] = botParticipant.split("@");
    botParticipant = `${left.split(":")[0]}@${domain}`;
  }
  if (String(destinoJid).endsWith("@g.us") && botParticipant) {
    contextInfo.participant = botParticipant;
  }

  const interactiveMessage = {
    nativeFlowMessage: {
      buttons: [{
        name: "review_order",
        buttonParamsJson: JSON.stringify(base),
      }],
      messageParamsJson: "{}",
    },
    contextInfo,
  };

  try {
    const sent = await sock.sendMessage(destinoJid, { interactiveMessage });
    logger?.info?.(
      `[COBRANCA] pedido nativo atualizado ref=${pend.reference} ` +
      `order=${orderStatus} msg=${sent?.key?.id || "?"}`
    );
    return true;
  } catch (e) {
    logger?.warn?.(`[COBRANCA] review_order ${orderStatus} falhou: ${e?.message || e}`);
    return false;
  }
}

async function _avisarPagamentoConfirmado(sock, destinoJid, {
  label, valor, paymentId, reference, userJid
}) {
  const destino = String(destinoJid || "").trim();
  if (!destino) return false;

  const pagador = String(userJid || "").trim();
  const numero = pagador.split("@")[0].split(":")[0].replace(/\D/g, "");
  const mencao = numero ? `@${numero}` : "Jogador";

  const texto =
    `╭━━━ ✅ *PAGAMENTO APROVADO*\n` +
    `┃\n` +
    `┣› 👤 ${mencao}\n` +
    `┣› 💳 Pagamento recebido com sucesso.\n` +
    `┣› 💰 ${String(label || "Pagamento")}: *R$ ${Number(valor || 0).toFixed(2).replace(".", ",")}*\n` +
    (reference ? `┣› 🧾 Cobrança: *${reference}*\n` : "") +
    `┃\n` +
    `╰━━━ 🩷 Rayssa MD`;

  let ultimoErro = null;
  for (let tentativa = 1; tentativa <= 3; tentativa++) {
    try {
      const content = { text: texto };
      if (pagador) content.mentions = [pagador];
      await sock.sendMessage(destino, content);
      logger?.info?.(
        `[COBRANCA] aviso enviado para=${pagador || "?"} destino=${destino} ` +
        `tentativa=${tentativa} payment=${paymentId || "?"}`
      );
      return true;
    } catch (e) {
      ultimoErro = e;
      logger?.warn?.(`[COBRANCA] aviso pagamento tentativa ${tentativa}/3 falhou: ${e?.message || e}`);
      if (tentativa < 3) await new Promise(r => setTimeout(r, 750 * tentativa));
    }
  }
  logger?.error?.(`[COBRANCA] não foi possível avisar pagamento no WhatsApp: ${ultimoErro?.message || ultimoErro || "erro desconhecido"}`);
  return false;
}

async function iniciarCobrancaPersonalizada(sock, userJid, dados) {
  const valor = Number(dados.valor);
  if (!isFinite(valor) || valor <= 0) return { ok: false, msg: "Valor inválido" };

  const pix = await mpCriarPix(valor, dados.label || `Rayssa MD — ${dados.tipo}`);
  if (!pix || !pix.payment_id || !pix.copy_paste) return { ok: false, msg: "Falha ao gerar PIX" };

  const destinoJid = String(dados.destinoJid || userJid);
  const label = String(dados.label || dados.tipo || "Fatura via Pix");

  Qp.ins.run(
    pix.payment_id, userJid, String(dados.tipo || "outro"),
    valor, label, JSON.stringify({ ...(dados.extra || {}), destinoJid }),
    _now2(),
  );

  if (typeof dados.callback === "function") {
    _callbacksCobranca.set(pix.payment_id, dados.callback);
  }

  // A cobrança real do Mercado Pago é exibida como payment nativo do WhatsApp
  // no MESMO chat/grupo em que foi solicitada. Nada é redirecionado ao PV.
  let qrMsg = null;
  let reference = _paymentReference(pix.payment_id);
  try {
    const sent = await _enviarCobrancaPixNativa(
      sock,
      destinoJid,
      pix,
      valor,
      label,
      dados.quoted || null,
    );
    qrMsg = sent.msg;
    reference = sent.reference;
    dados._nativeInitialParams = sent.params;
  } catch (e) {
    logger?.error?.(`[COBRANCA] payment nativo falhou: ${e?.message || e}`);
    Qp.cancel.run(pix.payment_id);
    _callbacksCobranca.delete(pix.payment_id);
    return { ok: false, msg: "Não foi possível enviar a cobrança nativa" };
  }

  _pixPendentes.set(userJid, {
    copy_paste: pix.copy_paste,
    qrMsg,
    valor,
    label,
    expira_em: pix.expira_em,
    payment_id: pix.payment_id,
    reference,
    destinoJid,
    userJid: String(userJid),
    nativeInitialParams: dados._nativeInitialParams || null,
    isIOS: !!dados.isIOS,
  });

  const inicio = Date.now();
  const timeoutMs = (PIX_EXPIRA_MIN + 1) * 60_000;
  const intv = setInterval(async () => {
    if (Date.now() - inicio > timeoutMs) {
      clearInterval(intv);
      Qp.cancel.run(pix.payment_id);
      _callbacksCobranca.delete(pix.payment_id);
      const pend = _pixPendentes.get(userJid);
      _pixPendentes.delete(userJid);
      try {
        await sock.sendMessage(
          destinoJid,
          { text: "⏱ *PIX expirado.* Use o comando novamente para gerar um novo." },
          pend?.qrMsg ? { quoted: pend.qrMsg } : undefined,
        );
      } catch {}
      return;
    }

    const st = await mpVerificar(pix.payment_id);
    if (st === "approved") {
      clearInterval(intv);
      Qp.aprov.run(_now2(), pix.payment_id);
      const cb = _callbacksCobranca.get(pix.payment_id);
      _callbacksCobranca.delete(pix.payment_id);
      const pend = _pixPendentes.get(userJid);
      _pixPendentes.delete(userJid);

      // Mercado Pago é a fonte de verdade. Só depois de "approved" a Rayssa
      // marca a cobrança do WhatsApp como paga e executa o crédito/ativação.
      try { if (cb) await cb({ payment_id: pix.payment_id, valor }); }
      catch (e) { logger?.error?.(`[COBRANCA] callback erro: ${e.message}`); }

      // 1) tenta refletir "Pago" no card nativo;
      // 2) SEMPRE manda um aviso textual no grupo, independente do resultado.
      // Assim o usuário nunca fica sem confirmação visível.
      const statusNativo = await _marcarCobrancaPagaNoWhatsApp(sock, destinoJid, pend);
      logger?.info?.(`[COBRANCA] resultado status nativo=${statusNativo ? "ok" : "falhou"} payment=${pix.payment_id}`);

      // O envelope oficial observado no WhatsApp usa review_order para refletir
      // a evolução do pedido. Mantemos a mesma cobrança/reference_id.
      const preparandoNativo = await _atualizarPedidoNoWhatsApp(sock, destinoJid, pend, "preparing_to_ship");
      logger?.info?.(`[COBRANCA] pedido preparando=${preparandoNativo ? "ok" : "falhou"} payment=${pix.payment_id}`);

      // Para as cobranças automáticas da Rayssa, o callback acima já entregou/
      // ativou o produto. Portanto podemos finalizar o pedido após refletir o
      // estado intermediário, sem depender de ação manual no card.
      if (preparandoNativo) await new Promise(r => setTimeout(r, 1200));
      const concluidoNativo = await _atualizarPedidoNoWhatsApp(sock, destinoJid, pend, "completed");
      logger?.info?.(`[COBRANCA] pedido concluido=${concluidoNativo ? "ok" : "falhou"} payment=${pix.payment_id}`);

      await _avisarPagamentoConfirmado(sock, destinoJid, {
        label,
        valor,
        paymentId: pix.payment_id,
        reference: pend?.reference || reference,
        userJid: pend?.userJid || userJid,
      });
    } else if (st === "cancelled" || st === "rejected") {
      clearInterval(intv);
      Qp.cancel.run(pix.payment_id);
      _callbacksCobranca.delete(pix.payment_id);
      _pixPendentes.delete(userJid);
    }
  }, 8000);

  function _now2() { return Math.floor(Date.now() / 1000); }

  return {
    ok: true,
    msg: "Cobrança gerada no grupo — aguardando Mercado Pago",
    payment_id: pix.payment_id,
    reference_id: reference,
    copy_paste: pix.copy_paste,
    valor,
    label,
    destino_jid: destinoJid,
  };
}



// =====================================================================
//  CHECKOUT DO SITE — Mercado Pago + ativação sem mensagens no PV
// =====================================================================
db.exec(`
  CREATE TABLE IF NOT EXISTS pag_site_checkout (
    payment_id TEXT PRIMARY KEY,
    checkout_ref TEXT NOT NULL UNIQUE,
    plano_id INTEGER NOT NULL,
    dias INTEGER NOT NULL,
    horas INTEGER NOT NULL,
    valor REAL NOT NULL,
    label TEXT NOT NULL,
    email TEXT,
    telefone TEXT,
    grupo_jid TEXT,
    grupo_nome TEXT,
    status TEXT NOT NULL DEFAULT 'pendente',
    criado_em INTEGER NOT NULL,
    pago_em INTEGER,
    ativado_em INTEGER,
    expira_em INTEGER
  );
`);

// ── Carteira do site: recarga PIX com crédito idempotente ──────────────
db.exec(`
  CREATE TABLE IF NOT EXISTS pag_site_wallet (
    payment_id TEXT PRIMARY KEY,
    checkout_ref TEXT NOT NULL UNIQUE,
    telefone TEXT NOT NULL,
    valor REAL NOT NULL,
    status TEXT NOT NULL DEFAULT 'pendente',
    criado_em INTEGER NOT NULL,
    pago_em INTEGER
  );
`);

const QwalletSite = {
  byPay: db.prepare('SELECT * FROM pag_site_wallet WHERE payment_id=?'),
  byRef: db.prepare('SELECT * FROM pag_site_wallet WHERE checkout_ref=?'),
  ins: db.prepare(`INSERT INTO pag_site_wallet(payment_id,checkout_ref,telefone,valor,status,criado_em) VALUES(?,?,?,?,'pendente',?)`),
  paid: db.prepare(`UPDATE pag_site_wallet SET status='pago', pago_em=? WHERE payment_id=? AND status='pendente'`),
};

async function criarRecargaSaldoSite({ phone, amount, checkoutRef }) {
  const numero = _sitePhone(phone);
  if (!numero) throw new Error('Número de WhatsApp inválido.');
  const valor = Number(String(amount ?? '').replace(',', '.'));
  if (!Number.isFinite(valor) || valor < 1 || valor > 100000) throw new Error('Valor de recarga inválido.');
  const ref = String(checkoutRef || '').trim().slice(0, 80);
  if (!/^[A-Za-z0-9_-]{16,80}$/.test(ref)) throw new Error('Referência de checkout inválida.');
  const ja = QwalletSite.byRef.get(ref);
  if (ja) return { paymentId: String(ja.payment_id), status: ja.status, amount: Number(ja.valor) };
  const pix = await mpCriarPix(valor, `Recarga Rayssa MD - ${valor.toFixed(2)} RC`);
  if (!pix) throw new Error('Não foi possível gerar o PIX.');
  QwalletSite.ins.run(String(pix.payment_id), ref, numero, valor, Date.now());
  return { paymentId: String(pix.payment_id), status: 'pendente', amount: valor, copiaECola: pix.copy_paste, qrBase64: pix.qr_base64, expiraEm: pix.expira_em };
}

async function statusRecargaSaldoSite(paymentId) {
  const id = String(paymentId || '').trim();
  const row = QwalletSite.byPay.get(id);
  if (!row) throw new Error('Recarga não encontrada.');
  if (row.status === 'pago') {
    const saldoMod = await import('./saldo.js');
    return { status: 'pago', amount: Number(row.valor), balance: saldoMod.getSaldo(`${row.telefone}@s.whatsapp.net`) };
  }
  const st = await mpVerificar(id);
  if (st === 'approved') {
    // UPDATE condicional primeiro: só a primeira confirmação ganha crédito.
    const changed = QwalletSite.paid.run(Date.now(), id).changes;
    const saldoMod = await import('./saldo.js');
    if (changed) saldoMod.adicionarSaldo(`${row.telefone}@s.whatsapp.net`, Number(row.valor), `Recarga via site (R$ ${Number(row.valor).toFixed(2)})`, id, 'recarga');
    return { status: 'pago', amount: Number(row.valor), balance: saldoMod.getSaldo(`${row.telefone}@s.whatsapp.net`) };
  }
  return { status: st === 'pending' || st === 'in_process' ? 'pendente' : st, amount: Number(row.valor) };
}

const Qsite = {
  byPay: db.prepare('SELECT * FROM pag_site_checkout WHERE payment_id=?'),
  byRef: db.prepare('SELECT * FROM pag_site_checkout WHERE checkout_ref=?'),
  ins: db.prepare(`INSERT INTO pag_site_checkout(payment_id,checkout_ref,plano_id,dias,horas,valor,label,email,status,criado_em) VALUES(?,?,?,?,?,?,?,?,'pendente',?)`),
  paid: db.prepare(`UPDATE pag_site_checkout SET status='pago', pago_em=? WHERE payment_id=? AND status='pendente'`),
  active: db.prepare(`UPDATE pag_site_checkout SET status='ativo', telefone=?, grupo_jid=?, grupo_nome=?, ativado_em=?, expira_em=? WHERE payment_id=? AND status IN ('pago','ativo')`),
};

function _sitePhone(v) {
  const n = String(v || '').replace(/\D/g, '');
  return n.length >= 10 && n.length <= 15 ? n : '';
}

async function criarPagamentoSite({ planoId, email, checkoutRef }) {
  const plano = getPlanosAluguel().find(p => Number(p.id) === Number(planoId));
  if (!plano) throw new Error('Plano inválido.');
  const ref = String(checkoutRef || '').trim().slice(0, 80);
  if (!/^[A-Za-z0-9_-]{16,80}$/.test(ref)) throw new Error('Referência de checkout inválida.');
  const ja = Qsite.byRef.get(ref);
  if (ja) return { paymentId: String(ja.payment_id), status: ja.status, plano: { id: ja.plano_id, dias: ja.dias, horas: ja.horas, label: ja.label, valor: ja.valor } };
  const pix = await mpCriarPix(Number(plano.precoRC), `Rayssa MD - ${plano.label}`);
  if (!pix) throw new Error('Não foi possível gerar o PIX.');
  Qsite.ins.run(String(pix.payment_id), ref, Number(plano.id), Number(plano.dias), Number(plano.horas), Number(plano.precoRC), String(plano.label), String(email || '').trim().slice(0,160) || null, Date.now());
  return { paymentId: String(pix.payment_id), status: 'pendente', copiaECola: pix.copy_paste, qrBase64: pix.qr_base64, expiraEm: pix.expira_em, plano: { id: Number(plano.id), dias: Number(plano.dias), horas: Number(plano.horas), label: String(plano.label), valor: Number(plano.precoRC) } };
}

async function statusPagamentoSite(paymentId) {
  const id = String(paymentId || '').trim();
  const row = Qsite.byPay.get(id);
  if (!row) throw new Error('Pagamento não encontrado.');
  if (row.status === 'ativo') return { status: 'ativo', checkout: row };
  if (row.status === 'pago') return { status: 'pago', checkout: row };
  const st = await mpVerificar(id);
  if (st === 'approved') { Qsite.paid.run(Date.now(), id); return { status: 'pago', checkout: Qsite.byPay.get(id) }; }
  return { status: st === 'pending' || st === 'in_process' ? 'pendente' : st, checkout: row };
}

async function ativarPagamentoSite({ paymentId, inviteLink, phone }) {
  const id = String(paymentId || '').trim();
  const row0 = Qsite.byPay.get(id);
  if (!row0) throw new Error('Pagamento não encontrado.');
  if (row0.status === 'ativo' && row0.grupo_jid) {
    return { ok: true, alreadyActive: true, groupName: row0.grupo_nome || 'Grupo', expiresAt: Number(row0.expira_em || 0), days: Number(row0.dias || 0) };
  }
  const status = await statusPagamentoSite(id);
  if (status.status !== 'pago') throw new Error('O pagamento ainda não foi aprovado.');
  const numero = _sitePhone(phone);
  if (!numero) throw new Error('Número de WhatsApp inválido.');
  const match = String(inviteLink || '').match(/chat\.whatsapp\.com\/([A-Za-z0-9_-]+)/i);
  const code = match?.[1];
  if (!code) throw new Error('Link de grupo inválido.');
  const conn = _conn;
  if (!conn) throw new Error('Rayssa está offline.');
  let groupJid = null, groupName = 'Grupo', joinError = null;
  try {
    const info = await conn.groupGetInviteInfo(code).catch(() => null);
    groupJid = info?.id || null;
    groupName = String(info?.subject || groupName);
    try {
      const joined = await conn.groupAcceptInvite(code);
      const ret = typeof joined === 'string' ? joined : (joined?.id || joined?.gid || '');
      if (ret && ret !== '[object Object]') groupJid = ret;
    } catch (e) { joinError = e; }

    let confirmed = false;
    for (let i = 0; i < 6; i += 1) {
      if (groupJid) {
        try {
          const meta = await conn.groupMetadata(groupJid);
          if (meta?.id) { groupJid = String(meta.id); groupName = String(meta.subject || groupName); confirmed = true; break; }
        } catch {}
      }
      await new Promise(r => setTimeout(r, 700));
    }
    if (!confirmed) {
      const msg = String(joinError?.message || joinError || '').toLowerCase();
      if (/request|pending|approval|approve|restricted/.test(msg)) throw new Error('Este grupo exige aprovação para novos participantes. Aprove a entrada da Rayssa no grupo e tente novamente.');
      throw new Error('A Rayssa não conseguiu entrar no grupo. Gere um novo link de convite e confirme que a entrada de participantes está liberada.');
    }
  } catch (e) {
    throw e;
  }
  if (!groupJid) throw new Error('Não foi possível identificar o grupo.');
  const clienteJid = `${numero}@s.whatsapp.net`;
  const before = getAluguel(String(groupJid));
  const result = addAluguel(String(groupJid), clienteJid, Number(row0.horas));
  const totalHours = Number(result?.total || before?.horas || row0.horas);
  const expiresAt = Date.now() + Math.max(1, totalHours) * 3600000;
  Qsite.active.run(numero, String(groupJid), groupName.slice(0,160), Date.now(), expiresAt, id);
  try {
    const verbo = result?.renovado ? 'RENOVADO' : 'ATIVADO';
    await conn.sendMessage(String(groupJid), { text: `🩷 *RAYSSA MD ${verbo}*\n\nPlano: *${row0.label}*\nValidade adicionada: *${row0.dias} dias*\nStatus: *ativo*\n\nGerenciado pelo site oficial da Rayssa MD.` });
  } catch {}
  return { ok: true, groupName, groupJid: String(groupJid), expiresAt, days: Number(row0.dias), renewed: Boolean(result?.renovado) };
}

export {
  processarPV,
  tickPagamento,
  isAluguelAtivo,
  getSessao,
  setConn,
  onBotEnteredGroup,
  // novo:
  iniciarCobrancaPersonalizada,
  criarPagamentoSite,
  statusPagamentoSite,
  ativarPagamentoSite,
  criarRecargaSaldoSite,
  statusRecargaSaldoSite,
};


const pagamentoApi = {
  processarPV: processarPV,
  tickPagamento: tickPagamento,
  isAluguelAtivo: isAluguelAtivo,
  getSessao: getSessao,
  setConn: setConn,
  onBotEnteredGroup: onBotEnteredGroup,
  iniciarCobrancaPersonalizada: iniciarCobrancaPersonalizada,
  criarPagamentoSite,
  statusPagamentoSite,
  ativarPagamentoSite,
  criarRecargaSaldoSite,
  statusRecargaSaldoSite,
};
export default pagamentoApi;
